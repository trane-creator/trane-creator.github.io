// Kontakty a profil z data/profile.js: e-mail, LinkedIn, GitHub, životopis, fotka a certifikace.
// Prázdná nebo neplatná hodnota = prvek zůstane skrytý. Odkazy se pustí jen http(s) nebo relativní.

import { qs } from './util.js';

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

function url(value, { httpsOnly = false } = {}) {
  if (typeof value !== 'string') return '';
  const v = value.trim();
  if (!v) return '';
  if (/^https:\/\//i.test(v)) return v;
  if (!httpsOnly && /^http:\/\//i.test(v)) return v;
  // relativní cesta v repozitáři (assets/…), bez schématu a bez „//“
  if (!httpsOnly && /^[\w./-]+$/.test(v) && !v.startsWith('//') && !v.includes('..')) return v;
  return '';
}

function show(node, on) {
  if (node) node.hidden = !on;
}

export function initProfile() {
  const p = window.PROFILE || {};

  const email = typeof p.email === 'string' && EMAIL.test(p.email.trim()) ? p.email.trim() : '';
  show(qs('#contactEmail'), Boolean(email));
  if (email) {
    qs('#mailLink').setAttribute('href', `mailto:${email}`);
    qs('#copyEmail').setAttribute('data-email', email);
    qs('#mailText').textContent = email;
  }

  const linkedin = url(p.linkedin, { httpsOnly: true });
  show(qs('#liLinkedin'), Boolean(linkedin));
  if (linkedin) qs('#linkedinLink').setAttribute('href', linkedin);

  const github = url(p.github, { httpsOnly: true });
  show(qs('#liGithub'), Boolean(github));
  if (github) qs('#githubLink').setAttribute('href', github);

  const cv = url(p.cv);
  show(qs('#aboutCta'), Boolean(cv));
  if (cv) qs('#cvLink').setAttribute('href', cv);

  const photo = url(p.photo);
  const avatar = qs('#avatar');
  if (photo && avatar) {
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.onload = () => avatar.replaceChildren(img);
    img.src = photo;
  }

  const certs = Array.isArray(p.certifications) ? p.certifications.filter((c) => c && typeof c.name === 'string' && c.name.trim()) : [];
  const list = qs('#aboutCertList');
  show(qs('#aboutCerts'), certs.length > 0);
  if (list && certs.length) {
    list.replaceChildren(
      ...certs.map((c) => {
        const li = document.createElement('li');
        const href = url(c.url, { httpsOnly: true });
        if (href) {
          const a = document.createElement('a');
          a.href = href;
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = c.name.trim();
          li.append(a);
        } else li.textContent = c.name.trim();
        return li;
      })
    );
  }

  // strukturovaná data pro vyhledávače: doplní profily z data/profile.js
  const ld = qs('#ldPerson');
  if (ld) {
    try {
      const data = JSON.parse(ld.textContent);
      data.sameAs = [github, linkedin].filter(Boolean);
      if (photo) data.image = new URL(photo, location.href).href;
      ld.textContent = JSON.stringify(data);
    } catch (e) {
      /* necháme původní */
    }
  }
}
