'use strict';
// ==========================================================================
// LOBBY: the Multiplayer panel in the main menu. Create a room or join one with its 5-letter code,
// pick one of the four investigators, and the host starts the night.
// ==========================================================================
const Lobby = {
  g: null, $: id => document.getElementById(id), previews: [],

  init(game) {
    const $ = this.$; this.g = game;
    const saved = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
    $('mp-name').value = saved('silentshadows.mpname.v1');
    $('mp-server').value = saved('silentshadows.server.v1');
    $('mp-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    $('mp-code').addEventListener('keydown', e => { if (e.code === 'Enter') this.join(); });
    $('mp-create').addEventListener('click', () => this.create());
    $('mp-join').addEventListener('click', () => this.join());
    $('mp-leave').addEventListener('click', () => { Net.leave(); this.showView('connect'); this.say(''); });
    $('mp-start').addEventListener('click', () => Net.startNight($('mp-seed').value.trim()));
    $('mp-copy').addEventListener('click', () => { const c = Net.code; if (navigator.clipboard) navigator.clipboard.writeText(c).then(() => this.say('Code copied'), () => this.say('Your code is ' + c)); else this.say('Your code is ' + c); });
    $('mp-voice').addEventListener('click', async () => {
      if (VoiceChat.on) { VoiceChat.stop(); return; }
      this.say('Asking for the microphone...');
      const ok = await VoiceChat.enable(); this.say(ok ? 'Voice chat is on' : 'The microphone is not available'); VoiceChat.emit();
    });
    $('mp-voicemode').addEventListener('change', e => Net.setOpts({ voice: e.target.value }));
    $('mp-seed').addEventListener('keydown', e => e.stopPropagation());
    $('mp-diff').querySelectorAll('button').forEach(b => b.addEventListener('click', () => Net.setOpts({ diff: b.dataset.v })));
    $('mp-wait-ok').addEventListener('click', () => location.reload());
    document.querySelectorAll('.mp-leave').forEach(b => b.addEventListener('click', () => { Net.leave(); location.reload(); }));
    ['btn-mp-new', 'btn-mp-new2'].forEach(id => $(id).addEventListener('click', () => { if (Net.isHost) Net.startNight(''); }));
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) $('mp-enter').classList.remove('on'); });

    Net.on('joined', () => { this.showView('lobby'); this.say(''); this.render(); });
    Net.on('lobby', () => { if (Net.state === 'lobby') this.render(); });
    Net.on('error', msg => this.say(msg));
    Net.on('closed', (why, wasMatch) => this.closed(why, wasMatch));

    // spectating: Q / E (or the arrows) change who you watch. M mutes your microphone for the team.
    window.addEventListener('keydown', e => {
      if (!Net.active || (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))) return;
      if (game.mpSpectating && ['KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
        e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) game.mpCycle(e.code === 'KeyQ' || e.code === 'ArrowLeft' ? -1 : 1);
      } else if (e.code === 'KeyM' && VoiceChat.on && !e.repeat) VoiceChat.setMuted(!VoiceChat.muted);
    }, true);
  },

  say(msg) { const m = this.$('mp-msg'); m.textContent = msg ? T(msg) : ''; },
  showView(v) { this.$('mp-connect').hidden = v !== 'connect'; this.$('mp-lobby').hidden = v !== 'lobby'; },
  hide() { const p = this.$('side-panel'); if (p) { p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); } },

  name() { const n = this.$('mp-name').value.trim().replace(/\s+/g, ' ') || 'Player'; try { localStorage.setItem('silentshadows.mpname.v1', n === 'Player' ? '' : n); } catch (e) { /* storage blocked */ } return n; },
  server() { const s = this.$('mp-server').value.trim(); try { localStorage.setItem('silentshadows.server.v1', s); } catch (e) { /* storage blocked */ } return s || Net.defaultUrl(); },
  async create() { await this.go(() => Net.create(this.name())); },
  async join() {
    const code = this.$('mp-code').value.trim();
    if (code.length < 5) { this.say('Type the 5-letter room code first'); return; }
    await this.go(() => Net.join(code, this.name()));
  },
  async go(then) {
    this.say('Connecting...');
    try { await Net.connect(this.server()); then(); } catch (e) { this.say(e.message || 'Could not connect'); }
  },

  closed(why, wasMatch) {
    if (wasMatch) {
      this.$('mp-wait-title').textContent = T('Disconnected'); this.$('mp-wait-sub').textContent = T(why || 'The connection was lost');
      this.$('mp-wait').classList.add('on'); document.exitPointerLock(); return;
    }
    this.showView('connect'); this.say(why || '');
  },

  render() {
    const $ = this.$, N = Net;
    $('mp-code-big').textContent = N.code || '-----';
    const slots = $('mp-slots'); slots.textContent = '';
    for (let i = 0; i < NET_CFG.maxPlayers; i++) {
      const p = N.roster[i], d = document.createElement('div'); d.className = 'mp-slot' + (p ? '' : ' empty') + (p && p.id === N.id ? ' me' : '');
      const cv = document.createElement('canvas'); cv.width = 54; cv.height = 76; drawAvatarPreview(cv, p ? p.avatar : i, { dim: !p }); d.appendChild(cv);
      const t = document.createElement('div'); t.className = 'who';
      const nm = document.createElement('b'); nm.textContent = p ? p.name : T('Waiting for a player'); t.appendChild(nm);
      const tag = document.createElement('small'); tag.textContent = p ? (p.host ? T('Host') : '') + (p.id === N.id ? (p.host ? ' \u00b7 ' : '') + T('You') : '') : ''; t.appendChild(tag);
      d.appendChild(t); slots.appendChild(d);
    }
    const mine = N.roster.find(p => p.id === N.id); if (mine) N.avatarIdx = mine.avatar;
    const av = $('mp-avatars'); av.textContent = '';
    for (let i = 0; i < AVATARS.length; i++) {
      const used = N.roster.some(p => p.avatar === i && p.id !== N.id), cv = document.createElement('canvas'); cv.width = 54; cv.height = 76;
      cv.className = 'mp-av' + (N.avatarIdx === i ? ' sel' : '') + (used ? ' used' : ''); cv.title = AVATARS[i].name; drawAvatarPreview(cv, i, { dim: used });
      if (!used) cv.addEventListener('click', () => N.setAvatar(i)); av.appendChild(cv);
    }
    const host = N.isHost;
    $('mp-host-opts').hidden = !host; $('mp-guest-opts').hidden = host;
    $('mp-diff').querySelectorAll('button').forEach(b => { const on = b.dataset.v === N.opts.diff; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    $('mp-voicemode').value = N.opts.voice;
    $('mp-guest-opts').textContent = T('Night: {d}  \u00b7  Voice: {v}', { d: T({ easy: 'Easy', normal: 'Normal', nightmare: 'Nightmare' }[N.opts.diff] || 'Normal'), v: T(N.opts.voice === 'radio' ? 'Radio (everyone)' : 'Nearby only') });
    $('mp-start').hidden = !host; $('mp-wait-msg').hidden = host;
    VoiceChat.emit();
  }
};
window.addEventListener('load', () => { try { Lobby.init(window.__game); } catch (e) { console.error('[lobby]', e); } });
