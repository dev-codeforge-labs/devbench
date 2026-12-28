"""Capture complete Hibernate and JDBC proxy logs. Run with JDK 21 and Maven."""

import datetime
import json
import os
from pathlib import Path
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[3]
GENERATOR = Path(__file__).resolve().parent
OUTPUT = ROOT / "fixtures" / "hibernate-log"
CASES = (
    ("hibernate5", "5.6.15.Final", "hibernate5", "hibernate"),
    ("hibernate6", "6.6.59.Final", "hibernate6", "hibernate"),
    ("hibernate7", "7.4.18.Final", None, "hibernate"),
    ("p6spy", "p6spy 3.9.1 / Hibernate 7.4.18.Final", None, "p6spy"),
    ("datasource-proxy", "datasource-proxy 1.10.1 / Hibernate 7.4.18.Final", None, "datasource-proxy"),
)


def main():
    OUTPUT.mkdir(exist_ok=True)
    maven = ["cmd.exe", "/d", "/c", "mvn.cmd"] if os.name == "nt" else ["mvn"]
    for name, version, profile, mode in CASES:
        command = ["-B", "-q", "-Dstyle.color=never"]
        if profile:
            command.append(f"-P{profile}")
        command.extend(["compile", "exec:java", f"-Dexec.args={mode}"])
        run = subprocess.run(maven + sys.argv[1:] + command, cwd=GENERATOR, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, check=False)
        if run.returncode:
            sys.stderr.buffer.write(run.stdout)
            run.check_returncode()
        (OUTPUT / f"{name}.log").write_bytes(run.stdout)
        metadata = {
            "command": f"cd fixtures/generators/hibernate && mvn {' '.join(command)}",
            "tool": "Hibernate ORM" if mode == "hibernate" else mode,
            "toolVersion": version,
            "producedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "synthetic": False,
        }
        (OUTPUT / f"{name}.log.meta.json").write_text(json.dumps(metadata, indent=2) + "\n",
                                                      encoding="utf-8")


if __name__ == "__main__":
    main()
