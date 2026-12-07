/* INFINITY NIGHT — main interactions */

import { isSupabaseConfigured, supabase } from './supabaseClient.js';
import {
  authErrorMessage,
  getCurrentSession,
  resendConfirmation,
  signInAccount,
  signOutAccount,
  signUpAccount
} from './auth.js';
import {
  applicationErrorMessage,
  buildApplicationPayload,
  clearDraft,
  fetchMyApplications,
  loadDraft,
  saveDraft,
  STATUS_LABELS,
  submitApplication
} from './applications.js';
import { initParallax, initParticles, initSmokeTransition } from './effects.js';

(function () {
  'use strict';

  /* ── Header & mobile navigation ── */

  const header = document.getElementById('siteHeader');
  const nav = document.getElementById('siteNav');
  const navToggle = document.getElementById('navToggle');

  const onScroll = () => {
    header.classList.toggle('scrolled', window.scrollY > 24);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const closeNav = () => {
    nav.classList.remove('open');
    navToggle.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'เปิดเมนู');
  };

  navToggle.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    navToggle.classList.toggle('open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'ปิดเมนู' : 'เปิดเมนู');
  });

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeNav);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeNav();
  });

  document.addEventListener('click', (event) => {
    if (!nav.classList.contains('open')) return;
    if (nav.contains(event.target) || navToggle.contains(event.target)) return;
    closeNav();
  });

  /* ── Reveal on scroll ── */

  const revealItems = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('visible'));
  }

  /* ── Registration tabs ── */

  const tabs = Array.from(document.querySelectorAll('.role-tab'));
  const panels = {
    player: document.getElementById('panel-player'),
    admin: document.getElementById('panel-admin')
  };

  const activateTab = (name) => {
    tabs.forEach((tab) => {
      const isActive = tab.dataset.tab === name;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });
    Object.entries(panels).forEach(([key, panel]) => {
      panel.hidden = key !== name;
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));
  });

  /* ── Account / Supabase UI ── */

  const configNote = document.getElementById('configNote');
  const authBar = document.getElementById('authBar');
  const authEmail = document.getElementById('authEmail');
  const authLogout = document.getElementById('authLogout');
  const authToggle = document.getElementById('authToggle');
  const authPanel = document.getElementById('authPanel');
  const authNotice = document.getElementById('authNotice');
  const loginForm = document.getElementById('loginForm');
  const loginEmail = document.getElementById('lEmail');
  const loginPassword = document.getElementById('lPassword');
  const loginError = document.getElementById('loginError');
  const verifyCard = document.getElementById('verifyCard');
  const verifyEmail = document.getElementById('verifyEmail');
  const verifyFeedback = document.getElementById('verifyFeedback');
  const resendButton = document.getElementById('resendVerify');
  const verifyLogin = document.getElementById('verifyLogin');
  const joinForms = document.getElementById('joinForms');
  const myStatus = document.getElementById('myStatus');
  const statusList = document.getElementById('statusList');
  const pEmail = document.getElementById('pEmail');
  const aEmail = document.getElementById('aEmail');

  const roleLabels = { player: 'ผู้เล่น', admin: 'แอดมิน' };

  let activeUser = null;
  let resuming = false;

  const siteOrigin = /^https?:$/.test(window.location.protocol) ? window.location.origin : '';

  if (configNote && !isSupabaseConfigured) configNote.hidden = false;

  const setNotice = (message) => {
    if (authNotice) authNotice.textContent = message || '';
  };

  const setButtonBusy = (button, busy) => {
    if (!button) return;
    button.disabled = busy;
    button.classList.toggle('is-busy', busy);
  };

  const openAuthPanel = () => {
    if (!authPanel) return;
    authPanel.hidden = false;
    authPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (loginEmail) loginEmail.focus({ preventScroll: true });
  };

  const hideVerifyCard = () => {
    if (verifyCard) verifyCard.hidden = true;
    if (joinForms) joinForms.hidden = false;
  };

  const showVerifyCard = (email) => {
    if (!verifyCard) return;
    if (verifyEmail) verifyEmail.textContent = email;
    if (verifyFeedback) verifyFeedback.textContent = '';
    verifyCard.hidden = false;
    if (joinForms) joinForms.hidden = true;
    verifyCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const setEmailLock = (email) => {
    [pEmail, aEmail].forEach((input) => {
      if (!input) return;
      input.readOnly = Boolean(email);
      if (email) input.value = email;
    });
  };

  const formatDateTime = (iso) => {
    try {
      return new Intl.DateTimeFormat('th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const refreshMyStatus = async () => {
    if (!myStatus || !statusList || !activeUser || !supabase) {
      if (myStatus) myStatus.hidden = true;
      return;
    }
    try {
      const applications = await fetchMyApplications();
      statusList.innerHTML = '';
      if (!applications.length) {
        myStatus.hidden = true;
        return;
      }
      applications.forEach((application) => {
        const item = document.createElement('li');
        const role = document.createElement('span');
        role.textContent = roleLabels[application.role] || application.role;
        const badge = document.createElement('span');
        badge.className = 'status-badge status-' + (application.status || 'pending');
        badge.textContent = STATUS_LABELS[application.status] || application.status || 'รอตรวจสอบ';
        item.append(role, badge);
        if (application.interview_at) {
          const when = document.createElement('span');
          when.className = 'status-meta';
          when.textContent = 'นัดสัมภาษณ์: ' + formatDateTime(application.interview_at);
          item.append(when);
        }
        statusList.append(item);
      });
      myStatus.hidden = false;
    } catch {
      myStatus.hidden = true;
    }
  };

  const updateAuthUI = (user) => {
    activeUser = user ?? null;
    if (!authBar) return;

    const signedIn = Boolean(user);
    authBar.hidden = !signedIn;
    if (authToggle) authToggle.hidden = signedIn;

    if (signedIn) {
      if (authEmail) authEmail.textContent = user.email || '';
      setEmailLock(user.email);
      if (authPanel) authPanel.hidden = true;
      hideVerifyCard();
      refreshMyStatus();
    } else {
      setEmailLock(null);
      if (myStatus) myStatus.hidden = true;
      setNotice('');
    }
  };

  const showRoleSuccess = (role, values) => {
    const isAdmin = role === 'admin';
    const form = document.getElementById(isAdmin ? 'adminForm' : 'playerForm');
    const success = document.getElementById(isAdmin ? 'adminSuccess' : 'playerSuccess');
    if (!form || !success) return;

    activateTab(role);
    success.querySelector('.success-message').textContent = isAdmin
      ? 'ได้รับใบสมัครแอดมินจาก ' + values.name + ' แล้ว ทีมงานจะตรวจสอบและติดต่อกลับทางอีเมล'
      : 'ยินดีต้อนรับ ' + values.name + '! ใบสมัครผู้เล่นของคุณถูกบันทึกแล้ว';
    form.hidden = true;
    success.hidden = false;
    hideVerifyCard();
    refreshMyStatus();
    success.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const runApplicationFlow = async (role, values) => {
    if (!supabase) {
      throw new Error('ยังไม่ได้เชื่อมต่อ Supabase — กรุณาตั้งค่า .env.local ก่อน');
    }

    const session = await getCurrentSession();
    let user = session?.user ?? null;

    if (!user) {
      const data = await signUpAccount(
        values.email,
        values.password,
        { name: values.name, role },
        siteOrigin
      );
      user = data.user ?? null;

      if (!data.session) {
        saveDraft({
          role,
          name: values.name,
          email: values.email,
          age: Number.isFinite(values.age) ? values.age : null,
          discord: values.discord || '',
          reason: values.reason || '',
          experience: values.experience || ''
        });
        return { status: 'needsVerification', email: values.email };
      }
    }

    await submitApplication(buildApplicationPayload(role, values, user));
    clearDraft();
    return { status: 'submitted' };
  };

  const resumePendingApplication = async (user) => {
    if (resuming) return;
    const draft = loadDraft();
    if (!draft || !user?.email) return;
    if (String(draft.email).toLowerCase() !== String(user.email).toLowerCase()) return;

    resuming = true;
    try {
      await submitApplication(buildApplicationPayload(draft.role, draft, user));
      clearDraft();
      showRoleSuccess(draft.role, draft);
    } catch (error) {
      if (error?.code === '23505') {
        clearDraft();
        refreshMyStatus();
        setNotice('คุณมีใบสมัครบทบาทนี้อยู่แล้ว');
      } else {
        setNotice(applicationErrorMessage(error));
      }
    } finally {
      resuming = false;
    }
  };

  if (authToggle) {
    authToggle.addEventListener('click', () => {
      if (!authPanel) return;
      if (authPanel.hidden) {
        openAuthPanel();
      } else {
        authPanel.hidden = true;
      }
    });
  }

  if (verifyLogin) verifyLogin.addEventListener('click', openAuthPanel);

  if (resendButton) {
    resendButton.addEventListener('click', async () => {
      if (!verifyEmail || !verifyFeedback) return;
      setButtonBusy(resendButton, true);
      verifyFeedback.textContent = '';
      try {
        await resendConfirmation(verifyEmail.textContent.trim(), siteOrigin);
        verifyFeedback.textContent = 'ส่งอีเมลยืนยันอีกครั้งแล้ว';
      } catch (error) {
        verifyFeedback.textContent = error.message;
      } finally {
        setButtonBusy(resendButton, false);
      }
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (loginError) loginError.textContent = '';
      const email = loginEmail.value.trim();
      const password = loginPassword.value;
      if (!email || !password) {
        if (loginError) loginError.textContent = 'กรุณากรอกอีเมลและรหัสผ่าน';
        return;
      }
      const submitButton = loginForm.querySelector('button[type="submit"]');
      setButtonBusy(submitButton, true);
      try {
        await signInAccount(email, password);
        loginPassword.value = '';
      } catch (error) {
        if (loginError) loginError.textContent = error.message;
      } finally {
        setButtonBusy(submitButton, false);
      }
    });
  }

  if (authLogout) {
    authLogout.addEventListener('click', () => {
      signOutAccount();
    });
  }

  /* ── Signup forms ── */

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const emailRule = (value) => {
    if (!value.trim()) return 'กรุณากรอกอีเมล';
    if (!emailPattern.test(value.trim())) return 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@domain.com';
    return '';
  };

  const passwordRule = (value) => {
    if (!value) return 'กรุณากำหนดรหัสผ่าน';
    if (value.length < 8) return 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
    return '';
  };

  const ageRule = (value) => {
    const raw = String(value ?? '').trim();
    if (!raw) return 'กรุณากรอกอายุ';
    const age = Number(raw);
    if (!Number.isInteger(age)) return 'อายุต้องเป็นตัวเลขจำนวนเต็ม';
    if (age < 14) return 'ต้องมีอายุอย่างน้อย 14 ปีบริบูรณ์';
    if (age > 99) return 'กรุณาตรวจสอบอายุอีกครั้ง';
    return '';
  };

  const wireForm = (config) => {
    const form = document.getElementById(config.formId);
    const success = document.getElementById(config.successId);
    const resetButton = success.querySelector('.reset-form');
    const errorEl = document.getElementById(config.errorId);

    const clearField = (id) => {
      const fieldError = document.getElementById(id + '-err');
      if (fieldError) fieldError.textContent = '';
      const input = document.getElementById(id);
      if (input && input.type !== 'checkbox') input.classList.remove('invalid');
    };

    Object.keys(config.validators).forEach((id) => {
      const input = document.getElementById(id);
      const eventName = input.type === 'checkbox' ? 'change' : 'input';
      input.addEventListener(eventName, () => clearField(id));
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();

      let firstInvalid = null;

      Object.keys(config.validators).forEach((id) => {
        const input = document.getElementById(id);
        const value = input.type === 'checkbox' ? input.checked : input.value;
        const message = config.validators[id](value);

        const fieldError = document.getElementById(id + '-err');
        if (fieldError) fieldError.textContent = message;
        if (input.type !== 'checkbox') input.classList.toggle('invalid', Boolean(message));

        if (message && !firstInvalid) firstInvalid = input;
      });

      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid.focus({ preventScroll: true });
        return;
      }

      const submitButton = form.querySelector('button[type="submit"]');
      if (errorEl) errorEl.textContent = '';
      setNotice('');
      setButtonBusy(submitButton, true);

      try {
        const values = config.collect();
        const result = await runApplicationFlow(config.role, values);

        if (result.status === 'needsVerification') {
          showVerifyCard(result.email);
          return;
        }

        success.querySelector('.success-message').textContent = config.buildMessage(values);
        form.hidden = true;
        success.hidden = false;
        clearDraft();
        refreshMyStatus();
        success.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (error) {
        if (errorEl) errorEl.textContent = error.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
        if (String(error.message || '').includes('เข้าสู่ระบบ')) openAuthPanel();
      } finally {
        setButtonBusy(submitButton, false);
      }
    });

    resetButton.addEventListener('click', () => {
      success.hidden = true;
      form.hidden = false;
      const firstField = document.getElementById(Object.keys(config.validators)[0]);
      firstField.focus();
    });
  };

  wireForm({
    formId: 'playerForm',
    successId: 'playerSuccess',
    errorId: 'playerFormError',
    role: 'player',
    validators: {
      pName: (value) => {
        const name = value.trim();
        if (!name) return 'กรุณากรอกชื่อที่ใช้เล่น';
        if (name.length < 2) return 'ชื่อต้องมีอย่างน้อย 2 ตัวอักษร';
        return '';
      },
      pAge: ageRule,
      pEmail: emailRule,
      pPassword: (value) => (activeUser ? '' : passwordRule(value)),
      pTerms: (checked) => (checked ? '' : 'กรุณายอมรับกฎของชุมชนก่อนสมัคร')
    },
    collect: () => ({
      name: document.getElementById('pName').value.trim(),
      email: document.getElementById('pEmail').value.trim(),
      password: document.getElementById('pPassword').value,
      age: Number(document.getElementById('pAge').value),
      discord: document.getElementById('pDiscord').value.trim(),
      reason: '',
      experience: ''
    }),
    buildMessage: (values) => 'ยินดีต้อนรับ ' + values.name + '! ใบสมัครผู้เล่นของคุณถูกบันทึกแล้ว'
  });

  wireForm({
    formId: 'adminForm',
    successId: 'adminSuccess',
    errorId: 'adminFormError',
    role: 'admin',
    validators: {
      aName: (value) => {
        const name = value.trim();
        if (!name) return 'กรุณากรอกชื่อผู้ดูแล';
        if (name.length < 2) return 'ชื่อต้องมีอย่างน้อย 2 ตัวอักษร';
        return '';
      },
      aEmail: emailRule,
      aPassword: (value) => (activeUser ? '' : passwordRule(value)),
      aReason: (value) => {
        const reason = value.trim();
        if (!reason) return 'กรุณาเล่าเหตุผลที่อยากเป็นแอดมิน';
        if (reason.length < 20) return 'กรุณากรอกเหตุผลอย่างน้อย 20 ตัวอักษร';
        return '';
      },
      aTerms: (checked) => (checked ? '' : 'กรุณายอมรับกฎของชุมชนและหน้าที่แอดมิน')
    },
    collect: () => ({
      name: document.getElementById('aName').value.trim(),
      email: document.getElementById('aEmail').value.trim(),
      password: document.getElementById('aPassword').value,
      age: null,
      discord: '',
      reason: document.getElementById('aReason').value.trim(),
      experience: document.getElementById('aExp').value.trim()
    }),
    buildMessage: (values) =>
      'ได้รับใบสมัครแอดมินจาก ' + values.name + ' แล้ว ทีมงานจะตรวจสอบข้อมูลและติดต่อกลับไปที่ ' + values.email
  });

  if (supabase) {
    getCurrentSession()
      .then((session) => {
        updateAuthUI(session?.user ?? null);
        if (session?.user) resumePendingApplication(session.user);
      })
      .catch(() => updateAuthUI(null));

    supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      updateAuthUI(user);
      if (event === 'SIGNED_IN' && user) resumePendingApplication(user);
    });
  }

  /* ── Footer year ── */

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ── Red cursor trail (desktop) ── */

  const cursorCanvas = document.getElementById('cursorFx');

  if (
    cursorCanvas &&
    window.matchMedia('(pointer: fine)').matches &&
    window.matchMedia('(hover: hover)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    const ctx = cursorCanvas.getContext('2d');
    const particles = [];
    const MAX_PARTICLES = 140;
    let width = 0;
    let height = 0;
    let running = false;
    let lastX = null;
    let lastY = null;
    let magicX = 0;
    let magicY = 0;
    let targetX = 0;
    let targetY = 0;
    let magicOpacity = 0;
    let magicPulse = 0;
    let magicOn = false;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const budget = Math.sqrt(3600000 / Math.max(1, width * height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2, budget);
      cursorCanvas.width = Math.round(width * dpr);
      cursorCanvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawn = (x, y) => {
      particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.5) * 0.9 + 0.25,
        size: 2.5 + Math.random() * 4.5,
        life: 1,
        decay: 0.02 + Math.random() * 0.02,
        hue: 348 + Math.random() * 18,
        spark: Math.random() < 0.18
      });
      if (particles.length > MAX_PARTICLES) {
        particles.splice(0, particles.length - MAX_PARTICLES);
      }
    };

    const drawMagic = (time) => {
      if (magicOpacity <= 0.02) return;

      const pulse = magicPulse;
      const spin = time * 0.0011;
      const ring = 19 + Math.sin(time * 0.0026) * 1.4 + pulse * 9;

      ctx.save();
      ctx.translate(magicX, magicY);
      ctx.globalAlpha = magicOpacity;

      const aura = ctx.createRadialGradient(0, 0, 0, 0, 0, ring + 12);
      aura.addColorStop(0, 'rgba(255, 90, 100, ' + (0.1 + pulse * 0.12) + ')');
      aura.addColorStop(0.62, 'rgba(230, 57, 70, ' + (0.05 + pulse * 0.08) + ')');
      aura.addColorStop(1, 'rgba(230, 57, 70, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, ring + 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, ring + 7, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 57, 70, ' + (0.14 + pulse * 0.14) + ')';
      ctx.lineWidth = 9;
      ctx.stroke();

      ctx.save();
      ctx.rotate(spin);
      ctx.strokeStyle = 'rgba(255, 92, 104, ' + (0.82 + pulse * 0.18) + ')';
      ctx.lineWidth = 1.5;
      const segments = 7;
      for (let i = 0; i < segments; i += 1) {
        const startAngle = (i / segments) * Math.PI * 2;
        const endAngle = startAngle + ((Math.PI * 2) / segments) * 0.58;
        ctx.beginPath();
        ctx.arc(0, 0, ring, startAngle, endAngle);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(255, 130, 140, ' + (0.42 + pulse * 0.25) + ')';
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + spin * 0.4;
        const inner = ring + 5;
        const outer = inner + (i % 2 === 0 ? 6.5 : 3.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(-spin * 0.62);
      ctx.strokeStyle = 'rgba(255, 140, 148, ' + (0.34 + pulse * 0.2) + ')';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const startAngle = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, ring + 8, startAngle, startAngle + 0.66);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(-spin * 1.5);
      const sigil = 7 + pulse * 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -sigil);
      ctx.lineTo(sigil * 0.58, 0);
      ctx.lineTo(0, sigil);
      ctx.lineTo(-sigil * 0.58, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 168, 174, ' + (0.75 + pulse * 0.25) + ')';
      ctx.fill();
      ctx.restore();

      for (let i = 0; i < 3; i += 1) {
        const angle = time * 0.0023 + (i * Math.PI * 2) / 3;
        const orbit = ring + 8 + Math.sin(time * 0.004 + i * 1.7) * 2.4;
        const motX = Math.cos(angle) * orbit;
        const motY = Math.sin(angle) * orbit * 0.85;
        const twinkle = 0.5 + 0.5 * Math.sin(time * 0.006 + i);

        ctx.globalAlpha = magicOpacity * (0.25 + 0.35 * twinkle);
        ctx.beginPath();
        ctx.arc(motX, motY, 4.5 + twinkle * 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(230, 57, 70, 0.5)';
        ctx.fill();

        ctx.globalAlpha = magicOpacity * (0.55 + 0.45 * twinkle);
        ctx.beginPath();
        ctx.arc(motX, motY, 1.4 + twinkle * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 190, 194, 1)';
        ctx.fill();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      magicOpacity += ((magicOn ? 1 : 0) - magicOpacity) * 0.16;
      magicPulse *= 0.92;
      if (magicPulse < 0.01) magicPulse = 0;
      if (magicOpacity > 0.01) {
        magicX += (targetX - magicX) * 0.24;
        magicY += (targetY - magicY) * 0.24;
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.99;
        p.vy = p.vy * 0.99 + 0.02;
        p.life -= p.decay;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const radius = p.size * (0.6 + p.life * 1.8);
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
        glow.addColorStop(0, 'hsla(' + p.hue + ', 100%, 68%, ' + 0.55 * p.life + ')');
        glow.addColorStop(0.45, 'hsla(' + p.hue + ', 100%, 52%, ' + 0.25 * p.life + ')');
        glow.addColorStop(1, 'hsla(350, 100%, 45%, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();

        if (p.spark) {
          const arm = radius * 1.6;
          ctx.strokeStyle = 'hsla(' + p.hue + ', 100%, 78%, ' + 0.5 * p.life + ')';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x - arm, p.y);
          ctx.lineTo(p.x + arm, p.y);
          ctx.moveTo(p.x, p.y - arm);
          ctx.lineTo(p.x, p.y + arm);
          ctx.stroke();
        }
      }

      drawMagic(time || 0);

      if (particles.length === 0 && magicOpacity <= 0.02) {
        running = false;
        magicOpacity = 0;
        ctx.clearRect(0, 0, width, height);
        return;
      }

      requestAnimationFrame(draw);
    };

    const start = () => {
      if (running) return;
      running = true;
      requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      cursorCanvas.classList.add('active');

      const x = event.clientX;
      const y = event.clientY;

      targetX = x;
      targetY = y;
      if (!magicOn) {
        magicX = x;
        magicY = y;
      }
      magicOn = true;

      if (lastX !== null) {
        const distance = Math.hypot(x - lastX, y - lastY);
        const steps = Math.min(4, Math.floor(distance / 16));
        for (let s = 1; s <= steps; s += 1) {
          spawn(lastX + ((x - lastX) * s) / (steps + 1), lastY + ((y - lastY) * s) / (steps + 1));
        }
      }

      spawn(x, y);
      lastX = x;
      lastY = y;
      start();
    }, { passive: true });

    window.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      const x = event.clientX;
      const y = event.clientY;
      targetX = x;
      targetY = y;
      if (!magicOn) {
        magicX = x;
        magicY = y;
      }
      magicOn = true;
      magicPulse = 1;
      for (let i = 0; i < 10; i += 1) spawn(x, y);
      cursorCanvas.classList.add('active');
      start();
    }, { passive: true });

    const release = () => {
      lastX = null;
      lastY = null;
      magicOn = false;
      cursorCanvas.classList.remove('active');
      start();
    };

    document.addEventListener('mouseleave', release);
    window.addEventListener('blur', release);
  }

  /* ── Ambient effects ── */

  initSmokeTransition();
  initParticles();
  initParallax();
})();
