#!/usr/bin/env python3
"""С Mac: python3 scripts/set_tbank_credentials.py. Ввод происходит на сервере."""
import os
import shlex
from pathlib import Path


def update():
    import fcntl
    import getpass
    import re
    import stat
    import subprocess
    import tempfile

    os.chdir("/root/legal_address_service")
    path = Path(".env.production")
    keys = ("TBANK_TERMINAL_KEY", "TBANK_PASSWORD")
    with open(".tbank-settings.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        original = path.read_bytes()
        content = original.decode()
        patterns = [re.compile(r"^(?:[ \t]*export[ \t]+)?[ \t]*" + k + r"[ \t]*=.*$", re.M) for k in keys]
        for pattern in patterns:
            if pattern.search(content) and pattern.search(content).group().split("=", 1)[1].strip() not in ("", "''", '""'):
                raise SystemExit("В файле уже есть значение. Сначала проверьте его в настройках сервера.")
        values = [getpass.getpass(label + " (ввод скрыт): ") for label in ("Боевой TerminalKey", "Боевой Password")]
        if not all(v and v.isprintable() and v == v.strip() for v in values) or values[0].upper().endswith("DEMO"):
            raise SystemExit("Нужны боевые значения без крайних пробелов и управляющих символов.")
        for key, value, pattern in zip(keys, values, patterns):
            encoded = value.replace("\\", "\\\\").replace('"', '\\"').replace("$", "$$")
            line = f'{key}="{encoded}"'
            content = pattern.sub(lambda _: line, content) if pattern.search(content) else content.rstrip("\n") + "\n" + line + "\n"
        with tempfile.NamedTemporaryFile(dir=".", delete=False) as tmp:
            candidate = Path(tmp.name)
        try:
            candidate.write_text(content)
            # Проверяем, что Compose прочтёт специальные символы без искажения.
            result = subprocess.run(["docker", "compose", "--env-file", str(candidate), "config", "--environment"],
                                    capture_output=True)
            parsed = dict(s.split("=", 1) for s in result.stdout.decode().splitlines() if "=" in s)
            if result.returncode or any(parsed.get(k) != v for k, v in zip(keys, values)):
                raise SystemExit("Compose не подтвердил значения. Запись отменена.")
            if path.read_bytes() != original:
                raise SystemExit("Файл изменился во время ввода. Запустите ещё раз.")
            metadata = path.stat()
            os.chown(candidate, metadata.st_uid, metadata.st_gid)
            os.chmod(candidate, stat.S_IMODE(metadata.st_mode) & 0o600)
            os.replace(candidate, path)
        finally:
            candidate.unlink(missing_ok=True)
    print("Сохранено. Compose прочитал оба значения. Рабочий контейнер продолжает с прежними настройками.")


if __name__ == "__main__":
    # SSH передаёт только код. getpass читает удалённый терминал, эхо отключено.
    import inspect
    source = "import os\nfrom pathlib import Path\n" + inspect.getsource(update) + "\nupdate()"
    os.execvp("ssh", ["ssh", "-t", "uradres-prod", "python3 -c " + shlex.quote(source)])
