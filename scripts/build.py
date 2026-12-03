"""Package an explicit production allowlist; never copy the project tree."""
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent

def build():
    manifest = json.loads((ROOT / 'manifest.json').read_text())
    if manifest['permissions'] != ['scripting', 'storage'] or manifest['host_permissions'] != ['https://www.youtube.com/*']:
        raise ValueError('Permission scope changed; review before packaging')
    if any(key in manifest for key in ('content_scripts', 'externally_connectable', 'web_accessible_resources', 'optional_permissions', 'optional_host_permissions')):
        raise ValueError('Unexpected extension surface')
    files = ['manifest.json', 'background.js', 'popup.html', 'popup.css', 'popup.js', 'content.js', 'common.js', 'i18n.js', 'boot.js', 'playlist.js', 'links.js', 'settings.js', 'zoom.js', 'themes.js', 'icons.js', 'privacy.html', 'PRIVACY.md', 'LICENSE']
    files += [f'_locales/{lang}/messages.json' for lang in ('ko', 'en')]
    files += [f'icons/theme-{color}-{size}.png' for color in ('orange', 'green', 'blue', 'purple', 'pink', 'teal') for size in (16, 32, 48, 128)]
    out = ROOT / 'dist'
    out.mkdir(exist_ok=True)
    archive = out / f'youtube-tab-controller-public-{manifest["version"]}.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in files:
            source = ROOT / name
            if source.is_symlink():
                raise ValueError(f'Unexpected symlink: {name}')
            entry = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o644 << 16
            z.writestr(entry, source.read_bytes())
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    (out / 'SHA256SUMS.txt').write_text(f'{digest}  {archive.name}\n')
    print(f'{archive.name}: {len(files)} files, SHA-256 {digest}')

if __name__ == '__main__':
    build()
