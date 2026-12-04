"""Package an explicit production allowlist; never copy the project tree."""
import hashlib
import json
from pathlib import Path
import zipfile
import argparse
import re

ROOT = Path(__file__).resolve().parent.parent

def build(oauth_config=None, output_dir=None):
    from build_site import build as build_site
    build_site()
    manifest = json.loads((ROOT / 'manifest.json').read_text())
    if 'oauth2' in manifest or 'key' in manifest:
        raise ValueError('Keep OAuth identity out of the source manifest; use --oauth-config for a local configured build')
    if manifest['permissions'] != ['scripting', 'storage', 'identity'] or manifest['host_permissions'] != ['https://www.youtube.com/*', 'https://www.googleapis.com/*', 'https://oauth2.googleapis.com/*']:
        raise ValueError('Permission scope changed; review before packaging')
    if any(key in manifest for key in ('content_scripts', 'externally_connectable', 'web_accessible_resources', 'optional_permissions', 'optional_host_permissions')):
        raise ValueError('Unexpected extension surface')
    if oauth_config:
        from configure_oauth import extension_id
        config = json.loads(Path(oauth_config).read_text())
        if not re.fullmatch(r'\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com',config.get('client_id','')):
            raise ValueError('A configured Chrome extension OAuth client ID is required')
        extension_id(config['extension_key'])
        manifest['key'] = config['extension_key']
        manifest['oauth2'] = {'client_id':config['client_id'],'scopes':['https://www.googleapis.com/auth/youtube.force-ssl']}
    files = ['manifest.json', 'background.js', 'popup.html', 'popup.css', 'popup.js', 'content.js', 'common.js', 'i18n.js', 'boot.js', 'playlist.js', 'youtube-api.js', 'account.js', 'account-panels.js', 'settings.js', 'zoom.js', 'themes.js', 'icons.js', 'privacy.html', 'PRIVACY.md', 'terms.html', 'TERMS.md', 'LICENSE']
    files += [f'_locales/{lang}/messages.json' for lang in ('ko', 'en')]
    files += [f'icons/theme-{color}-{size}.png' for color in ('orange', 'green', 'blue', 'purple', 'pink', 'teal') for size in (16, 32, 48, 128)]
    out = Path(output_dir) if output_dir else ROOT / 'dist'
    out.mkdir(exist_ok=True)
    suffix = '-configured' if oauth_config else ''
    archive = out / f'youtube-tab-controller-public-{manifest["version"]}{suffix}.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in files:
            source = ROOT / name
            if source.is_symlink():
                raise ValueError(f'Unexpected symlink: {name}')
            entry = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            entry.compress_type = zipfile.ZIP_DEFLATED
            entry.external_attr = 0o644 << 16
            data = (json.dumps(manifest,ensure_ascii=False,indent=2)+'\n').encode() if name == 'manifest.json' else source.read_bytes()
            z.writestr(entry, data)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    (out / f'SHA256SUMS{suffix}.txt').write_text(f'{digest}  {archive.name}\n')
    print(f'{archive.name}: {len(files)} files, SHA-256 {digest}')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--oauth-config',help='Local JSON file; never included in the archive')
    parser.add_argument('--output-dir',help='Optional isolated output directory for verification')
    args = parser.parse_args()
    build(args.oauth_config,args.output_dir)
