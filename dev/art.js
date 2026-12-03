// Preview-only artwork and banner. Excluded from the extension archive.
thumbUrl = () => 'dev/thumb.svg';
bestImage = async () => 'dev/thumb.svg';
const demoBadge = document.createElement('small');
demoBadge.textContent = 'DEMO';
demoBadge.style.cssText = 'font-size:9px;color:var(--accent-text);margin-right:3px';
document.querySelector('.header').insertBefore(demoBadge,document.querySelector('.btn-info'));
document.title = 'DEMO · Public PC widget';
