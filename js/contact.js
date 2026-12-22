/* Contact form: validation in Turkish, sending through FormSubmit, success and error states.
   The recipient is the form's action address (https://formsubmit.co/<e-posta>), set in src/pages/iletisim.main.html. */
(() => {
    'use strict';

    const form = document.getElementById('projectForm');
    if (!form) return;

    const status = document.getElementById('formStatus');
    const success = document.getElementById('formSuccess');
    const resetButton = document.getElementById('formReset');
    const sendButton = form.querySelector('.send-button');
    const sendLabel = sendButton?.firstChild;
    const fallbackEmail = 'info@onemoredesign.com.tr';
    const endpoint = form.action.replace('://formsubmit.co/', '://formsubmit.co/ajax/');
    const emailPattern = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

    const messages = {
        name: 'Lütfen adınızı ve soyadınızı yazın.',
        email: 'Lütfen geçerli bir e-posta adresi yazın (ör. ad@sirket.com).',
        message: 'Lütfen projenizden kısaca bahsedin.',
        kvkk: 'Lütfen aydınlatma metnini okuduğunuzu belirtin.',
        acik_riza: 'Form yurt dışındaki bir servisle iletildiği için açık rızanız gerekiyor. Dilerseniz bize e-posta ile yazabilirsiniz.'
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
        const fields = ['name', 'email', 'message', 'kvkk', 'acik_riza'].map((name) => form.elements[name]);
        const invalid = fields.filter((input) => !checkField(input));
        form.classList.add('was-validated');
        if (invalid.length) {
            invalid[0].focus();
            invalid[0].reportValidity();
            return false;
        }
        return true;
    }

    function payload() {
        const data = new FormData(form);
        const services = data.getAll('services').join(', ');
        return {
            _subject: `Yeni proje: ${read('name')}${read('company') ? ` (${read('company')})` : ''}`,
            _template: 'table',
            _replyto: read('email'),
            _honey: read('_honey'),
            'Ad Soyad': read('name'),
            'Şirket': read('company') || 'Belirtilmedi',
            'E-posta': read('email'),
            'Telefon': read('phone') || 'Belirtilmedi',
            'İhtiyaçlar': services || 'Birlikte belirleyelim',
            'Takvim': read('timeline') || 'Henüz net değil',
            'Bütçe': read('budget') || 'Belirtilmedi',
            'Proje hakkında': read('message'),
            'KVKK aydınlatma metni': 'Okundu ve anlaşıldı',
            'Yurt dışına aktarım açık rızası': `Verildi (${new Date().toLocaleString('tr-TR')})`
        };
    }

    function mailtoFallback() {
        const body = Object.entries(payload())
            .filter(([key]) => !key.startsWith('_'))
            .map(([key, value]) => `${key}: ${value}`)
            .join('\n');
        return `mailto:${fallbackEmail}?subject=${encodeURIComponent('Yeni proje / One More Design')}&body=${encodeURIComponent(body)}`;
    }

    function setBusy(busy) {
        form.setAttribute('aria-busy', String(busy));
        if (!sendButton) return;
        sendButton.disabled = busy;
        if (sendLabel) sendLabel.nodeValue = busy ? 'Gönderiliyor… ' : 'Gönder ';
    }

    function showSuccess() {
        form.hidden = true;
        if (success) {
            success.hidden = false;
            success.focus({ preventScroll: true });
            success.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function showError() {
        if (!status) return;
        status.dataset.tone = 'error';
        status.textContent = 'Mesajınız şu an gönderilemedi. Lütfen biraz sonra tekrar deneyin ya da ';
        const link = document.createElement('a');
        link.href = mailtoFallback();
        link.textContent = 'e-posta ile gönderin';
        status.append(link, '.');
    }

    form.addEventListener('input', (event) => {
        if (form.classList.contains('was-validated')) checkField(event.target);
        else if (typeof event.target.setCustomValidity === 'function') event.target.setCustomValidity('');
        if (status?.dataset.tone !== 'busy') setStatus('');
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (form.getAttribute('aria-busy') === 'true') return;
        if (!validate()) return;

        // Bots fill the hidden field; pretend it worked and send nothing.
        if (read('_honey')) {
            showSuccess();
            return;
        }

        setBusy(true);
        setStatus('Mesajınız gönderiliyor…', 'busy');

        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 20000);

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(payload()),
                signal: controller.signal
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || String(result.success) !== 'true') {
                throw new Error(result.message || `HTTP ${response.status}`);
            }
            setStatus('');
            showSuccess();
        } catch (error) {
            console.warn('İletişim formu gönderilemedi:', error);
            showError();
        } finally {
            window.clearTimeout(timer);
            setBusy(false);
        }
    });

    resetButton?.addEventListener('click', () => {
        form.reset();
        form.classList.remove('was-validated');
        form.querySelectorAll('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));
        setStatus('');
        success.hidden = true;
        form.hidden = false;
        form.elements.name?.focus();
    });

    // Without JavaScript FormSubmit redirects back here with ?gonderildi=1.
    if (params.get('gonderildi') === '1') showSuccess();
})();
