"""Start the React preview with the same command used before the migration."""
import argparse
import shutil
import subprocess
from pathlib import Path

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=4175)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    npm = shutil.which('npm')
    if not npm or not (root / 'node_modules/vite').is_dir():
        parser.exit(1, 'Для просмотра установите Node.js и выполните npm install в папке проекта.\n')
    try:
        raise SystemExit(subprocess.call([npm, 'run', 'dev', '--', '--host', args.host, '--port', str(args.port)], cwd=root))
    except KeyboardInterrupt:
        pass
