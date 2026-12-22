/* Contact form: validates in Turkish, then opens the visitor's own e-mail app with the message filled in.
   Nothing is sent to a third-party form service. The recipient is the form's mailto: action in
   src/pages/iletisim.main.html. */
(() => {
    'use strict';

    const form = document.getElementById('projectForm');
    if (!form) return;

    const status = document.getElementById('formStatus');
    const panel = document.getElementById('formSuccess');
    const hint = document.getElementById('draftHint');
    const draft = document.getElementById('formDraft');
    const draftStatus = document.getElementById('draftStatus');
    const copyButton = document.getElementById('copyDraft');
    const openLink = document.getElementById('openMail');
    const resetButton = document.getElementById('formReset');
    const defaultHint = hint?.innerHTML;
    // Some e-mail apps and Windows cut or ignore longer mailto: links.
    const maxLinkLength = 1900;
    const emailPattern = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

    const messages = {
        name: 'Lütfen adınızı ve soyadınızı yazın.',
        email: 'Lütfen geçerli bir e-posta adresi yazın (ör. ad@sirket.com).',
        message: 'Lütfen projenizden kısaca bahsedin.',
        kvkk: 'Lütfen aydınlatma metnini okuduğunuzu belirtin.'
    };

    const projectNames = {
        ecopak: 'Ecopak',
        robomation: 'Robomation',
        kuver: 'Kuver Professional',
        zeron: 'Zeron Lock',
        skyart: 'Skyart',
        'ecopak-trx': 'Ecopak TRX'
    };

    const params = new URLSearchParams(window.location.search);
    const project = projectNames[params.get('proje')];
    if (project && form.elements.message) {
        form.elements.message.value = `${project} projesine benzer bir çalışma hakkında görüşmek istiyorum.\n\n`;
    }

    function read(name) {
        return String(form.elements[name]?.value ?? '').trim();
    }

    function setStatus(text, tone = '') {
        if (!status) return;
        status.textContent = text;
        status.dataset.tone = tone;
    }

    function checkField(input) {
        if (!input || !messages[input.name]) return true;
        const value = input.type === 'checkbox' ? (input.checked ? 'on' : '') : input.value.trim();
        let message = '';
        if (!value) message = messages[input.name];
        else if (input.name === 'email' && !emailPattern.test(value)) message = messages.email;
        input.setCustomValidity(message);
        input.toggleAttribute('aria-invalid', Boolean(message));
        return !message;
    }

    function validate() {
        const fields = ['name', 'email', 'message', 'kvkk'].map((name) => form.elements[name]);
        const invalid = fields.filter((input) => !checkField(input));
        form.classList.add('was-validated');
        if (invalid.length) {
            invalid[0].focus();
            invalid[0].reportValidity();
            return false;
        }
        return true;
    }

    function subject() {
        return `Yeni proje: ${read('name')}${read('company') ? ` (${read('company')})` : ''}`;
    }

    function messageText() {
        const services = new FormData(form).getAll('services').join(', ');
        const lines = [
            ['Ad Soyad', read('name')],
            ['Şirket', read('company')],
            ['E-posta', read('email')],
            ['Telefon', read('phone')],
            ['İhtiyaçlar', services],
            ['Takvim', read('timeline')],
            ['Bütçe', read('budget')]
        ].filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`);
        return [...lines, '', 'Proje hakkında:', read('message'), '', 'KVKK Aydınlatma Metni: Okudum ve anladım'].join('\n');
    }

    function mailLink(body) {
        const base = `${form.getAttribute('action')}?subject=${encodeURIComponent(subject())}`;
        return body ? `${base}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}` : base;
    }

    function showDraft() {
        const text = messageText();
        const fullLink = mailLink(text);
        const fits = fullLink.length <= maxLinkLength;

        draft.textContent = text;
        draftStatus.textContent = '';
        openLink.href = fits ? fullLink : mailLink('');
        if (fits) hint.innerHTML = defaultHint;
        else hint.textContent = 'Mesajınız uzun olduğu için e-postaya otomatik eklenemiyor. Önce metni kopyalayın, sonra e-posta uygulamasını açıp yapıştırın ve gönderin.';

        form.hidden = true;
        panel.hidden = false;
        panel.focus({ preventScroll: true });
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (fits) openLink.click();
    }

    async function copyDraft() {
        try {
            await navigator.clipboard.writeText(draft.textContent);
            draftStatus.textContent = 'Metin kopyalandı.';
        } catch {
            const range = document.createRange();
            range.selectNodeContents(draft);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            draftStatus.textContent = 'Metin seçildi; kopyalamak için Ctrl+C (Mac’te ⌘C) kullanın.';
        }
    }

    form.addEventListener('input', (event) => {
        if (form.classList.contains('was-validated')) checkField(event.target);
        else if (typeof event.target.setCustomValidity === 'function') event.target.setCustomValidity('');
        setStatus('');
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (validate()) showDraft();
    });

    copyButton?.addEventListener('click', copyDraft);

    // The answers stay in place, so the visitor can correct them and prepare the message again.
    resetButton?.addEventListener('click', () => {
        panel.hidden = true;
        form.hidden = false;
        form.elements.name?.focus();
    });
})();
