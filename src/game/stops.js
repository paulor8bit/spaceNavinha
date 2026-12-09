'use strict';
// ---------- Paradas do mapa do universo: lojas espaciais e eventos ----------
// Usam a sucata DESTA corrida (G.scrap). O que sobrar continua indo para o Hangar no fim.

function stopScale() { return 1 + (G.sector - 1) * 0.2; }
function price(v) { return Math.round((v * stopScale()) / 5) * 5; }
function stopHurt() {
  const p = G.player;
  if (p.shield > 0) { p.shield = 0; Sound.play('shield'); return 'O escudo absorveu o golpe.'; }
  p.hp = Math.max(1, p.hp - 1); Sound.play('hurt'); FX.shake(0.4); FX.flash(PAL.red, 0.3);
  return '';
}
function giveScrap(n) { n = Math.round(n); G.scrap += n; Sound.play('buy'); return n; }

const CARD_PRICE = { common: 45, rare: 70, epic: 95 };
const PERK_PRICE = { common: 55, rare: 85, epic: 125 };

// ---------------- eventos ----------------
const EVENTS = [
  { id: 'derelict', title: 'Nave à Deriva', icon: 'box', color: '#7fe9ff',
    text: 'Uma nave de carga flutua sem energia. Os sensores mostram sucata no porão... e algo se mexendo lá dentro.',
    choices: () => [
      { label: 'Investigar o porão', sub: '60%: muita sucata · 40%: emboscada (-1 vida)', run() {
        if (Math.random() < 0.6) return { text: `Você encontrou ${giveScrap((45 + G.sector * 15) * rand(0.8, 1.3))} de sucata intacta!`, good: true };
        const sh = stopHurt(); return { text: 'Era uma armadilha! Torretas de defesa abriram fogo. ' + (sh || '(-1 vida)'), good: false };
      } },
      { label: 'Recolher só os destroços de fora', sub: `+${price(15)} sucata garantida`, run: () => ({ text: `Você recolheu ${giveScrap(price(15))} de sucata sem riscos.`, good: true }) },
    ] },
  { id: 'merchant', title: 'Mercador Encapuzado', icon: 'star', color: '#ff7ae0',
    text: 'Um mercador misterioso oferece um artefato raro. Ele aceita sucata... ou um pedaço da blindagem da sua nave.',
    choices: () => [
      { label: 'Trocar 1 de vida máxima pelo artefato', sub: 'Ganha um aprimoramento raro ou épico', ok: G.stats.maxHp > 2, run() {
        G.stats.maxHp--; G.player.hp = Math.min(G.player.hp, G.stats.maxHp);
        const pk = rollPerks(1, 'rare')[0]; applyPerk(pk); Sound.play('powerup');
        return { text: `Sua blindagem ficou mais fina (-1 vida máxima), mas você ganhou: ${pk.name}!`, good: true };
      } },
      { label: `Pagar ${price(80)} de sucata`, sub: 'Ganha um aprimoramento raro ou épico', ok: G.scrap >= price(80), run() {
        G.scrap -= price(80); const pk = rollPerks(1, 'rare')[0]; applyPerk(pk); Sound.play('powerup');
        return { text: `Negócio fechado! Você ganhou: ${pk.name}.`, good: true };
      } },
      { label: 'Recusar', sub: 'Seguir viagem', run: () => ({ text: 'O mercador some na escuridão tão rápido quanto apareceu.' }) },
    ] },
  { id: 'casino', title: 'Cassino Pirata', icon: 'dice', color: '#b98bff',
    text: 'Piratas montaram um cassino dentro de um asteroide oco e te desafiam para uma rodada.',
    choices: () => [
      { label: 'Apostar 40 de sucata', sub: '50%: ganha 100', ok: G.scrap >= 40, run() {
        G.scrap -= 40;
        if (Math.random() < 0.5) return { text: `Sorte grande! Você ganhou ${giveScrap(100)} de sucata.`, good: true };
        Sound.play('deny'); return { text: 'Perdeu os 40 de sucata. Os piratas riem da sua cara.', good: false };
      } },
      { label: 'Apostar 100 de sucata', sub: '45%: ganha 260', ok: G.scrap >= 100, run() {
        G.scrap -= 100;
        if (Math.random() < 0.45) return { text: `JACKPOT! Você ganhou ${giveScrap(260)} de sucata.`, good: true };
        Sound.play('deny'); return { text: 'A roleta não foi com a sua cara: -100 de sucata.', good: false };
      } },
      { label: 'Ir embora', sub: 'Jogo é para os fracos', run: () => ({ text: 'Você sai do cassino com a carteira intacta.' }) },
    ] },
  { id: 'medbay', title: 'Estação Médica', icon: 'heart', color: '#4dff88',
    text: 'Uma estação de reparos automatizada oferece serviços para naves de passagem.',
    choices: () => {
      const p = G.player, hurt = p.hp < G.stats.maxHp;
      return [
        { label: `Reparo completo (${price(40)} de sucata)`, sub: 'Recupera toda a vida', ok: hurt && G.scrap >= price(40), run() {
          G.scrap -= price(40); p.hp = G.stats.maxHp; Sound.play('heal'); return { text: 'Casco restaurado por completo!', good: true };
        } },
        { label: 'Reparo de emergência', sub: '+1 vida, grátis', ok: hurt, run() { p.hp++; Sound.play('heal'); return { text: 'Remendos rápidos: +1 vida.', good: true }; } },
        { label: 'Seguir viagem', sub: hurt ? '' : 'Sua nave já está inteira', run: () => ({ text: 'Você agradece e segue viagem.' }) },
      ];
    } },
  { id: 'anomaly', title: 'Fenda Temporal', icon: 'clock', color: '#3ef2ff',
    text: 'Uma fenda no espaço-tempo pulsa à sua frente. Do outro lado brilha tecnologia de outra era.',
    choices: () => [
      { label: 'Atravessar a fenda', sub: '70%: carta rara nova · 30%: perde uma carta', run() {
        if (Math.random() < 0.7) {
          const pool = CARDS.filter((c) => cardUnlocked(c) && c.rarity !== 'common');
          const c = pick(pool.length ? pool : CARDS.filter(cardUnlocked)); Deck.add(c.id); Sound.play('card');
          return { text: `Você trouxe a carta ${c.name} de outra linha do tempo!`, good: true };
        }
        const all = Deck.all();
        if (all.length <= 4) return { text: 'A fenda tentou arrancar uma carta do seu deck, mas ele resistiu!', good: true };
        const id = pick(all); Deck.remove(id); Sound.play('deny');
        return { text: `A fenda arrancou ${CARD_BY_ID[id].name} do seu deck!`, good: false };
      } },
      { label: 'Contornar a fenda', sub: 'Sem riscos', run: () => ({ text: 'Melhor não mexer com o tempo.' }) },
    ] },
  { id: 'arsenal', title: 'Arsenal Abandonado', icon: 'crit', color: '#ff8a3d',
    text: 'Uma base militar desativada guarda protótipos de armas. Os sistemas de defesa ainda piscam.',
    choices: () => [
      { label: 'Pegar um protótipo de arma', sub: 'Troca seu tiro automático · 50%: -1 vida', run() {
        const w = pick(WEAPONS.filter((x) => x.id !== 'blaster' && x.id !== G.weapon && x.id !== G.weapon2));
        const m = equipWeapon(w.id); Sound.play('powerup');
        let t = `Nova arma instalada: ${w.name} (${m}).`;
        if (Math.random() < 0.5) { const sh = stopHurt(); t += ' Mas um laser de defesa te acertou na saída. ' + (sh || '(-1 vida)'); }
        return { text: t, good: true, weapon: w };
      } },
      { label: 'Vasculhar o depósito', sub: `+${price(25)} sucata`, run: () => ({ text: `Você achou ${giveScrap(price(25))} de sucata em caixas velhas.`, good: true }) },
    ] },
  { id: 'distress', title: 'Pedido de Socorro', icon: 'shield', color: '#3ef2ff',
    text: 'Um cargueiro civil está sendo atacado por piratas e pede ajuda pelo rádio.',
    choices: () => [
      { label: 'Ajudar os civis', sub: '70%: sucata e uma carta · 30%: -1 vida', run() {
        if (Math.random() < 0.7) {
          const n = giveScrap(price(50)), c = pick(CARDS.filter(cardUnlocked)); Deck.add(c.id);
          return { text: `Os piratas fugiram! Os civis agradecem com ${n} de sucata e a carta ${c.name}.`, good: true };
        }
        const sh = stopHurt(), n = giveScrap(price(25));
        return { text: `Você espantou os piratas, mas levou um tiro. ${sh || '(-1 vida)'} Os civis deram ${n} de sucata.`, good: false };
      } },
      { label: 'Ignorar o pedido', sub: 'Seguir viagem', run: () => ({ text: 'O sinal some atrás de você...' }) },
    ] },
  { id: 'nebula', title: 'Nebulosa de Energia', icon: 'burst', color: '#a46bff',
    text: 'Você atravessa uma nebulosa carregada de energia pura. Os sistemas da nave começam a zumbir.',
    choices: () => [
      { label: 'Absorver a energia', sub: '+20% de recarga de energia das cartas nesta corrida', run() { G.stats.energyRate *= 1.2; Sound.play('powerup'); return { text: 'Seus reatores agora recarregam 20% mais rápido!', good: true }; } },
      { label: 'Recarregar escudo e casco', sub: 'Escudo ativo e +1 vida', run() {
        const p = G.player; p.shield = 1; p.hp = Math.min(G.stats.maxHp, p.hp + 1); Sound.play('heal');
        return { text: 'Escudo ativo e casco reparado.', good: true };
      } },
    ] },
];

// nebulosa de descanso (não sorteada como evento)
const REST_EVENT = { id: 'rest', title: 'Nebulosa de Descanso', icon: 'heart', color: '#4dff88',
  text: 'Uma nebulosa calma, longe de qualquer inimigo. A tripulação pode descansar, treinar ou revisar o equipamento. Escolha uma coisa.',
  choices: () => {
    const p = G.player, owned = PERKS.filter((pk) => perkLevel(pk.id) > 0 && perkLevel(pk.id) < pk.max);
    return [
      { label: 'Descansar', sub: 'Recupera até 3 de vida e ativa o escudo', run() {
        const before = p.hp; p.hp = Math.min(G.stats.maxHp, p.hp + 3); p.shield = 1; Sound.play('heal');
        return { text: `A tripulação descansou: +${p.hp - before} vida e escudo ativo.`, good: true };
      } },
      { label: 'Treinar', sub: owned.length ? '+1 nível num aprimoramento que você já tem' : 'Ganha um aprimoramento comum', run() {
        const pk = owned.length ? pick(owned) : rollPerks(1)[0]; applyPerk(pk); Sound.play('powerup');
        return { text: `Treino concluído: ${pk.name} (nível ${perkLevel(pk.id)}).`, good: true };
      } },
      { label: 'Revisar o deck', sub: 'Remove uma carta do deck, grátis', ok: Deck.all().length > 4, run() { Stops.removing = { price: 0, free: true }; return null; } },
    ];
  } };

// ---------------- tela da parada ----------------
const Stops = {
  node: null, kind: null, t: 0, items: [], ev: null, choices: [], result: null, removing: false,

  open(nd) {
    this.node = nd; this.kind = nd.type; this.t = 0; this.removing = false; this.result = null;
    if (this.kind === 'shop') this.items = this.rollShop();
    else if (this.kind === 'rest') { this.ev = REST_EVENT; this.choices = this.ev.choices(); }
    else {
      const seen = G.eventsSeen || (G.eventsSeen = []);
      let pool = EVENTS.filter((e) => !seen.includes(e.id));
      if (!pool.length) { G.eventsSeen = []; pool = EVENTS; }
      this.ev = pick(pool); G.eventsSeen.push(this.ev.id);
      this.choices = this.ev.choices();
    }
    Play.overlay = 'stop'; UI.resetFocus(); Sound.setDuck(0.5);
    Sound.play(this.kind === 'shop' ? 'buy' : 'warning');
  },
  leave() { Play.openRoutes(); },

  rollShop() {
    const items = [];
    const ws = shuffle(WEAPONS.filter((w) => w.id !== 'blaster' && w.id !== G.weapon && w.id !== G.weapon2)).slice(0, 2);
    for (const w of ws) items.push({ type: 'weapon', w, price: price(w.price) });
    const cards = shuffle(CARDS.filter(cardUnlocked)).slice(0, 2);
    for (const c of cards) items.push({ type: 'card', c, price: price(CARD_PRICE[c.rarity] || 60) });
    const pk = rollPerks(1)[0];
    items.push({ type: 'perk', p: pk, price: price(PERK_PRICE[pk.rarity] || 60) });
    this.services = [
      { id: 'repair', label: 'REPARO +1 VIDA', icon: 'heart', color: PAL.green, price: price(35) },
      { id: 'shield', label: 'ATIVAR ESCUDO', icon: 'shield', color: PAL.cyan, price: price(25) },
      { id: 'remove', label: 'REMOVER CARTA', icon: 'cards', color: PAL.purple, price: price(45) },
    ];
    return items;
  },

  buy(it) {
    G.scrap -= it.price; it.sold = true;
    Sound.play('powerup');
    if (it.type === 'weapon') { const m = equipWeapon(it.w.id); this.flashText(it.w.name + ' instalada · ' + m, it.w.color); }
    else if (it.type === 'card') { Deck.add(it.c.id); Sound.play('card'); this.flashText('Carta ' + it.c.name + ' no deck!', it.c.color); }
    else if (it.type === 'perk') { applyPerk(it.p); this.flashText(it.p.name + '!', RARITY[it.p.rarity].color); }
  },
  service(sv) {
    const p = G.player;
    if (sv.id === 'remove') { this.removing = sv; UI.resetFocus(); return; }
    G.scrap -= sv.price; sv.sold = true;
    if (sv.id === 'repair') { p.hp = Math.min(G.stats.maxHp, p.hp + 1); Sound.play('heal'); this.flashText('+1 vida', PAL.green); }
    if (sv.id === 'shield') { p.shield = 1; Sound.play('shieldUp'); this.flashText('Escudo ativo', PAL.cyan); }
  },
  flashText(s, color) { this.flash = { s, color, t: 0 }; },

  canService(sv) {
    const p = G.player;
    if (sv.sold || G.scrap < sv.price) return false;
    if (sv.id === 'repair') return p.hp < G.stats.maxHp;
    if (sv.id === 'shield') return p.shield < 1;
    if (sv.id === 'remove') return Deck.all().length > 4;
    return true;
  },

  draw(ctx) {
    this.t += Game.dt;
    ctx.fillStyle = 'rgba(4,3,14,0.96)'; ctx.fillRect(0, 0, VW, VH);
    if (this.kind === 'shop') this.drawShop(ctx);
    else if (this.removing) { this.scrapBadge(ctx); txt(ctx, 'REVISAR O DECK', VW / 2, 46, { size: 34, weight: 'bold', glow: 18, glowColor: PAL.green }); this.drawRemove(ctx); }
    else this.drawEvent(ctx);
    if (this.flash) {
      this.flash.t += Game.dt;
      const k = this.flash.t / 1.4;
      txt(ctx, this.flash.s, VW / 2, VH / 2 - 20 - k * 40, { size: 28, weight: 'bold', color: this.flash.color, stroke: 5, alpha: 1 - k });
      if (k >= 1) this.flash = null;
    }
  },

  scrapBadge(ctx) {
    const x = VW - 26, y = 44;
    drawIcon(ctx, 'coin', x - 150, y, 22, PAL.gold);
    txt(ctx, String(Math.floor(G.scrap)), x, y, { size: 24, weight: 'bold', align: 'right', color: PAL.gold, glow: 10, glowColor: PAL.gold });
    txt(ctx, 'sucata da corrida', x, y + 24, { size: 11, align: 'right', color: '#a8a4cc' });
  },
  priceTag(ctx, x, y, it, can) {
    if (it.sold) return txt(ctx, 'VENDIDO', x, y, { size: 15, weight: 'bold', color: '#7a789a' });
    drawIcon(ctx, 'coin', x - 26, y, 16, PAL.gold);
    txt(ctx, String(it.price), x - 12, y, { size: 18, weight: 'bold', align: 'left', color: can ? PAL.gold : PAL.red });
  },

  drawShop(ctx) {
    const k = easeOutCubic(clamp(this.t / 0.4, 0, 1));
    txt(ctx, 'LOJA ESPACIAL', VW / 2, 46, { size: 34, weight: 'bold', glow: 18, glowColor: PAL.gold, color: '#fff3c4', alpha: k });
    txt(ctx, this.node.name + ' · compre com a sucata desta corrida (o que sobrar vai para o Hangar)', VW / 2, 80, { size: 14, color: '#b9b4dd', alpha: k });
    this.scrapBadge(ctx);
    if (this.removing) return this.drawRemove(ctx);

    const n = this.items.length, cw = 218, ch = 318, gap = 16;
    const x0 = VW / 2 - (n * cw + (n - 1) * gap) / 2, y0 = 104;
    this.items.forEach((it, i) => {
      const e = easeOutBack(clamp((this.t - i * 0.06) / 0.35, 0, 1));
      const x = x0 + i * (cw + gap), y = y0 + (1 - e) * 100;
      const can = !it.sold && G.scrap >= it.price;
      const col = it.type === 'weapon' ? it.w.color : it.type === 'card' ? it.c.color : RARITY[it.p.rarity].color;
      ctx.globalAlpha = it.sold ? 0.45 : 1;
      if (UI.button(ctx, x, y, cw, ch, '', { color: col, disabled: !can, hotkey: 'Digit' + (i + 1), sound: 'select', r: 16 })) this.buy(it);
      if (!it.sold && it.type !== 'weapon') drawSynergyTag(ctx, it.type === 'card' ? 'card:' + it.c.id : it.p.id, x, y, cw);
      if (it.type === 'weapon') {
        txt(ctx, 'ARMA AUTOMÁTICA', x + cw / 2, y + 20, { size: 12, weight: 'bold', color: col });
        txt(ctx, it.w.name, x + cw / 2, y + 46, { size: it.w.name.length > 16 ? 15 : 17, weight: 'bold' });
        drawWeaponPreview(ctx, it.w, x + 12, y + 64, cw - 24, 80);
        drawLines(ctx, it.w.desc, x + cw / 2, y + 166, cw - 26, { size: 13, color: '#d6d2f5' });
        drawLines(ctx, weaponStats(it.w), x + cw / 2, y + ch - 82, cw - 20, { size: 11, color: rgba(col, 0.95), weight: 'bold' });
        if (!it.sold) txt(ctx, G.weapon2 ? 'substitui ' + weaponDef().name : 'a atual vira reserva', x + cw / 2, y + ch - 48, { size: 10, color: '#a8a4cc' });
      } else if (it.type === 'card') {
        txt(ctx, 'CARTA · custo ' + it.c.cost, x + cw / 2, y + 20, { size: 12, weight: 'bold', color: '#7fe9ff' });
        drawCard(ctx, it.c, x + 22, y + 36, cw - 44, ch - 92, { glow: 10 });
      } else {
        const p = it.p;
        txt(ctx, 'APRIMORAMENTO ' + RARITY[p.rarity].name.toUpperCase(), x + cw / 2, y + 20, { size: 11, weight: 'bold', color: col });
        ctx.beginPath(); ctx.arc(x + cw / 2, y + 92, 40, 0, TAU); ctx.fillStyle = 'rgba(8,6,24,0.85)'; ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
        drawIcon(ctx, p.icon, x + cw / 2, y + 92, 42, col);
        txt(ctx, p.name, x + cw / 2, y + 156, { size: 17, weight: 'bold' });
        drawLines(ctx, p.desc, x + cw / 2, y + 186, cw - 30, { size: 13, color: '#d6d2f5' });
      }
      this.priceTag(ctx, x + cw / 2, y + ch - 26, it, can);
      if (!it.sold && Input.lastType !== 'touch') txt(ctx, `[${i + 1}]`, x + cw - 20, y + 20, { size: 11, color: '#8884aa' });
      ctx.globalAlpha = 1;
    });

    // serviços
    const sw = 290, sh = 62, sg = 20, sy = y0 + ch + 22, sx0 = VW / 2 - (3 * sw + 2 * sg) / 2;
    this.services.forEach((sv, i) => {
      const can = this.canService(sv), x = sx0 + i * (sw + sg);
      ctx.globalAlpha = sv.sold ? 0.45 : 1;
      if (UI.button(ctx, x, sy, sw, sh, sv.label, { color: sv.color, icon: sv.icon, disabled: !can, size: 16, sub: sv.sold ? 'feito' : `${sv.price} de sucata`, subColor: can ? PAL.gold : '#8a88a8' })) this.service(sv);
      ctx.globalAlpha = 1;
    });
    const p = G.player;
    txt(ctx, `Vida ${p.hp}/${G.stats.maxHp} · Escudo ${p.shield ? 'ativo' : 'vazio'} · Arma: ${weaponDef().name}${G.weapon2 ? ' (reserva: ' + WEAPON_BY_ID[G.weapon2].name + ')' : ''} · Deck: ${Deck.all().length} cartas`, VW / 2, sy + sh + 22, { size: 13, color: '#b9b4dd' });
    if (UI.button(ctx, VW / 2 - 150, VH - 72, 300, 56, 'SAIR DA LOJA', { primary: true, color: PAL.gold, icon: 'arrows', hotkey: 'Escape' })) this.leave();
  },

  drawRemove(ctx) {
    const sv = this.removing, all = Deck.all().slice().sort();
    txt(ctx, sv.free ? 'Escolha a carta que sai do deck' : `Escolha a carta que sai do deck (${sv.price} de sucata)`, VW / 2, 124, { size: 20, weight: 'bold', color: PAL.purple });
    const n = all.length, per = Math.min(9, n), rows = Math.ceil(n / per);
    const cw = Math.min(118, (VW - 120) / per - 12), chh = cw * 1.36, gap = 12;
    const total = per * cw + (per - 1) * gap, x0 = VW / 2 - total / 2, y0 = 156;
    all.forEach((id, i) => {
      const c = CARD_BY_ID[id], r = Math.floor(i / per), j = i % per;
      const x = x0 + j * (cw + gap), y = y0 + r * (chh + 16);
      if (UI.button(ctx, x - 4, y - 4, cw + 8, chh + 8, '', { color: c.color, r: 10, sound: 'select' })) {
        G.scrap -= sv.price; sv.sold = true; Deck.remove(id); this.removing = false;
        Sound.play('powerup'); this.flashText(c.name + ' removida', PAL.purple);
        if (this.kind !== 'shop') this.result = { text: `Você tirou ${c.name} do deck. Agora as outras cartas aparecem mais.`, good: true };
      }
      drawCard(ctx, c, x, y, cw, chh, {});
    });
    if (rows > 3) txt(ctx, '...', VW / 2, VH - 110, { size: 20 });
    if (UI.button(ctx, VW / 2 - 120, VH - 72, 240, 52, 'CANCELAR', { color: '#9a95c8', hotkey: 'Escape' })) this.removing = false;
  },

  drawEvent(ctx) {
    const ev = this.ev, k = easeOutCubic(clamp(this.t / 0.4, 0, 1));
    this.scrapBadge(ctx);
    const pw = 820, px = VW / 2 - pw / 2, py = 70 + (1 - k) * 40, ph = VH - 140;
    ctx.globalAlpha = k;
    panel(ctx, px, py, pw, ph, { color: ev.color });
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * k;
    ctx.drawImage(glowSprite(ev.color, 128), VW / 2 - 80, py + 70 - 80, 160, 160);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = k;
    ctx.beginPath(); ctx.arc(VW / 2, py + 70, 42, 0, TAU); ctx.fillStyle = 'rgba(8,6,24,0.9)'; ctx.fill();
    ctx.strokeStyle = ev.color; ctx.lineWidth = 2; ctx.stroke();
    drawIcon(ctx, ev.icon, VW / 2, py + 70, 44, ev.color);
    txt(ctx, (this.kind === 'rest' ? 'DESCANSO · ' : 'EVENTO · ') + this.node.name, VW / 2, py + 136, { size: 12, weight: 'bold', color: '#a8a4cc' });
    txt(ctx, ev.title.toUpperCase(), VW / 2, py + 164, { size: 28, weight: 'bold', glow: 12, glowColor: ev.color });
    let y = py + 200;
    y += drawLines(ctx, ev.text, VW / 2, y, pw - 120, { size: 17, color: '#e0dcff' }) + 18;
    if (this.result) {
      const r = this.result;
      y += drawLines(ctx, r.text, VW / 2, y + 10, pw - 120, { size: 19, weight: 'bold', color: r.good === false ? PAL.orange : r.good ? PAL.green : '#ffffff' }) + 24;
      if (r.weapon) { drawWeaponPreview(ctx, r.weapon, VW / 2 - 160, y, 320, 70); y += 84; }
      if (UI.button(ctx, VW / 2 - 170, Math.min(y + 6, py + ph - 76), 340, 58, 'CONTINUAR VIAGEM', { primary: true, color: ev.color, icon: 'arrows', hotkey: 'Enter' })) this.leave();
    } else {
      this.choices.forEach((c, i) => {
        const ok = c.ok !== false;
        if (UI.button(ctx, VW / 2 - 320, y, 640, 64, c.label, { color: ev.color, disabled: !ok, size: 17, sub: c.sub || null, hotkey: 'Digit' + (i + 1), sound: 'select' })) {
          this.result = c.run(); this.t = 0.4;
          if (this.removing) UI.resetFocus();
        }
        if (Input.lastType !== 'touch') txt(ctx, `[${i + 1}]`, VW / 2 - 296, y + 32, { size: 12, color: '#8884aa' });
        y += 76;
      });
    }
    ctx.globalAlpha = 1;
  },
};
