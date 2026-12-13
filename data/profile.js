/* =====================================================================
   KONTAKTY A PROFIL
   ---------------------------------------------------------------------
   Vyplňte hodnoty mezi apostrofy a uložte (Commit changes). Za 1–2 minuty
   je to na webu. Prázdné '' = položka se na webu vůbec neukáže.

     email           e-mail pro tlačítka v sekci Kontakt, např. 'jmeno@domena.cz'
     linkedin        celý odkaz na profil, např. 'https://www.linkedin.com/in/vas-profil'
     github          celý odkaz na GitHub
     cv              odkaz na životopis v PDF, např. 'assets/cv.pdf'
                     (soubor nahrajte do složky assets přes Add file → Upload files)
     photo           čtvercová fotka, např. 'assets/img/foto.jpg' – bez ní se ukážou iniciály
     certifications  seznam certifikací; každá { name: '…', url: 'https://…' }
                     (url je odkaz na ověření, např. Microsoft Learn – smí chybět)

   Tip: text nesmí obsahovat apostrof ' – použijte ’.
   ===================================================================== */

window.PROFILE = {
  email: '',
  linkedin: '',
  github: 'https://github.com/trane-creator',
  cv: '',
  photo: '',
  certifications: [
    // { name: 'PL-300: Microsoft Power BI Data Analyst', url: 'https://learn.microsoft.com/…' },
  ],
};
