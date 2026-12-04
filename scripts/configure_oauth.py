"""Create local public-key identity / configure a Chrome-extension OAuth client.

No private key or client secret is stored. oauth.local.json is Git-ignored.
"""
import argparse
import base64
import hashlib
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def extension_id(key):
    digest = hashlib.sha256(base64.b64decode(key, validate=True)).hexdigest()[:32]
    return ''.join(chr(ord('a') + int(char, 16)) for char in digest)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--client-id')
    parser.add_argument('--project-id')
    args = parser.parse_args()
    target = ROOT / 'oauth.local.json'
    if target.exists():
        data = json.loads(target.read_text())
    else:
        data = {'extension_key':'','client_id':'','project_id':''}
    if not data.get('extension_key'):
        private = subprocess.run(['openssl','genpkey','-algorithm','RSA','-pkeyopt','rsa_keygen_bits:2048'],capture_output=True,check=True).stdout
        public = subprocess.run(['openssl','pkey','-pubout','-outform','DER'],input=private,capture_output=True,check=True).stdout
        data['extension_key'] = base64.b64encode(public).decode()
    if args.client_id:
        if not re.fullmatch(r'\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com',args.client_id):
            parser.error('Expected a Chrome extension OAuth client ID; never a client secret')
        data['client_id'] = args.client_id
    if args.project_id:
        data['project_id'] = args.project_id
    target.write_text(json.dumps(data,indent=2)+'\n')
    print('Extension ID:',extension_id(data['extension_key']))
    print('OAuth client configured:',bool(data['client_id']))
    print('Local configuration:',target.name)

if __name__ == '__main__':
    main()
