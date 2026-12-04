"""Generate the static public site and bundled legal pages from shared Markdown."""
from pathlib import Path
import html
import re

ROOT = Path(__file__).resolve().parent.parent
STYLE = '''
:root{color-scheme:light;--ink:#172822;--muted:#52645c;--line:#dce5df;--accent:#226e50}
*{box-sizing:border-box}body{margin:0;background:#f7faf7;color:var(--ink);font:16px/1.75 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
a{color:var(--accent);text-underline-offset:4px;overflow-wrap:anywhere}a:hover{text-decoration-thickness:2px}a:focus-visible{outline:3px solid #da8b32;outline-offset:4px}
header,footer{max-width:1000px;margin:auto;padding:24px 28px;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
header{border-bottom:1px solid var(--line)}.brand{font-weight:750;text-decoration:none;color:var(--ink)}nav{display:flex;gap:20px;flex-wrap:wrap;font-size:14px}
main{max-width:900px;margin:48px auto 72px;padding:0 28px}h1{font-size:clamp(30px,5vw,48px);line-height:1.2;letter-spacing:-.04em;margin:0 0 24px}h2{font-size:23px;line-height:1.4;margin:36px 0 12px;letter-spacing:-.02em}p,li{overflow-wrap:anywhere}p{margin:16px 0}li{margin:12px 0}ul{padding-left:24px}.kicker{color:var(--accent);font-size:13px;font-weight:700;letter-spacing:.08em}.intro{font-size:19px;color:var(--muted);max-width:680px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:32px 0}.card{padding:24px;border:1px solid var(--line);background:white;border-radius:16px}.card h2{margin:6px 0 12px;font-size:20px}.card p{font-size:14px;color:var(--muted)}.step{font-size:13px;font-weight:700;color:var(--accent)}.note{border-left:3px solid var(--accent);padding:14px 20px;background:#edf4ee;color:var(--muted)}footer{font-size:13px;color:var(--muted);border-top:1px solid var(--line)}.legal{max-width:800px}.legal h1{font-size:34px}.legal>p:first-of-type{color:var(--muted);font-size:14px}@media(max-width:680px){header,footer{padding:20px}main{margin:32px auto 48px;padding:0 20px}.cards{grid-template-columns:1fr}nav{gap:14px}.card{padding:20px}.legal h1{font-size:28px}}
'''

def inline(text):
    # Legal source contains plain URLs, never raw HTML or scripts.
    return re.sub(r'https://[^\s<>]+', lambda m: '<a href="'+m[0]+'">'+m[0]+'</a>', html.escape(text))

def markdown(source):
    output=[];paragraph=[];listing=False
    def flush():
        if paragraph: output.append('<p>'+inline(' '.join(paragraph))+'</p>');paragraph.clear()
    for line in source.splitlines()+['']:
        if not line.strip() or line.startswith('#') or line.startswith('- '):
            flush()
            if listing and not line.startswith('- '):output.append('</ul>');listing=False
        if line.startswith('#'):
            level=len(line)-len(line.lstrip('#'));title=line[level:].strip()
            output.append(f'<h{level}>'+inline(title)+f'</h{level}>')
        elif line.startswith('- '):
            if not listing:output.append('<ul>');listing=True
            output.append('<li>'+inline(line[2:])+'</li>')
        elif line.strip():paragraph.append(line)
    return '\n'.join(output)

def page(title,body,legal=False,bundled=False):
    home='https://github.com/Muring/youtube-tab-controller-public' if bundled else 'index.html'
    return f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Tab Controller for YouTube의 기능, Google 권한과 개인정보 처리 안내"><title>{html.escape(title)} · Tab Controller for YouTube</title><style>{STYLE}</style></head>
<body><header><a class="brand" href="{home}">Tab Controller for YouTube</a><nav aria-label="주요 메뉴"><a href="privacy.html">개인정보 / Privacy</a><a href="terms.html">이용약관 / Terms</a><a href="https://github.com/Muring/youtube-tab-controller-public">GitHub</a></nav></header>
<main class="{'legal' if legal else 'home'}">{body}</main>
<footer><span>Muring · Independent open-source extension</span><a href="https://github.com/Muring/youtube-tab-controller-public/issues">문의 / Contact</a></footer></body></html>'''

def build():
    out=ROOT/'docs';out.mkdir(exist_ok=True)
    for name,title,source in [('privacy','개인정보처리방침 / Privacy Policy','PRIVACY.md'),('terms','이용약관 / Terms of Use','TERMS.md')]:
        body=markdown((ROOT/source).read_text())
        (out/f'{name}.html').write_text(page(title,body,True))
        (ROOT/f'{name}.html').write_text(page(title,body,True,True))
    body='''<p class="kicker">PC CHROME EXTENSION · OPEN SOURCE</p>
<h1>열린 YouTube 탭을<br>한곳에서 제어하세요.</h1>
<p class="intro">재생·일시정지·음량 조절부터 내 재생목록까지.<br>계정 연결은 선택이며, 연결 시 조회·편집 권한을 함께 요청합니다.</p>
<div class="cards"><section class="card"><span class="step">01 · 계정 연결 없이</span><h2>탭 재생 제어</h2><p>열린 YouTube 영상의 재생, 탐색, 음량, 반복, PiP를 제어합니다. 별도 Google OAuth 연결이 필요하지 않습니다.</p></section>
<section class="card"><span class="step">02 · 계정 연결 후</span><h2>내 재생목록 보기</h2><p>Google 연결을 선택하면 조회·편집 권한을 한 번에 요청합니다. 내 재생목록과 목록 안의 영상을 살펴볼 수 있습니다.</p></section>
<section class="card"><span class="step">03 · 직접 선택한 작업만</span><h2>영상 저장과 관리</h2><p>연결할 때 승인한 권한으로 저장·삭제·목록 생성을 사용할 수 있습니다. 기존 조회 전용 계정은 첫 편집 시 권한을 추가 요청합니다.</p></section></div>
<h2>권한은 정확하게 안내합니다.</h2><p>Google은 재생목록 편집 전용 권한을 제공하지 않습니다. 편집 승인에는 동영상·평가·댓글·자막을 관리할 수 있는 넓은 권한이 포함됩니다. 이 앱은 그 권한을 사용자가 요청한 재생목록 작업에만 사용합니다.</p>
<p>OAuth 토큰은 Chrome Identity가 관리하고, 재생목록 데이터는 실행 중 메모리에만 보관합니다. 앱 자체 서버나 Supabase로 계정 데이터를 전송하지 않습니다. <a href="privacy.html">개인정보처리방침 읽기 →</a></p>
<p class="note">0.2.5 공개판은 제작자의 OAuth 설정을 포함하지 않습니다. PC 재생 제어는 바로 사용할 수 있고, 내 재생목록 기능은 각자 Google Cloud 프로젝트를 설정해 빌드해야 합니다. Google·YouTube의 공식 제품이 아니며, Google 검증이나 Chrome 웹 스토어 승인을 받았다는 의미가 아닙니다.</p>
<h2>About this extension</h2><p>An independent PC Chrome extension by Muring. Basic playback controls work without OAuth. Connecting your account requests access for reading and editing together. Existing read-only connections request an upgrade on their first edit. Google bundles broader video and comment permissions with playlist editing. The app uses that access only for playlist operations.</p><p>The 0.2.5 public ZIP contains no maintainer OAuth configuration. Playback controls work without login; account playlists require building with your own Google Cloud project. Read the <a href="privacy.html">Privacy Policy</a> and <a href="terms.html">Terms of Use</a>, or visit the <a href="https://github.com/Muring/youtube-tab-controller-public">source repository</a>.</p>'''
    (out/'index.html').write_text(page('앱 소개 / About',body))
    (out/'.nojekyll').write_text('')
    print('Built docs/index.html, privacy.html, terms.html and bundled legal pages')

if __name__=='__main__':build()
