const suits = [
  { name: 'Spades', symbol: '♠', red: false },
  { name: 'Hearts', symbol: '♥', red: true },
  { name: 'Clubs', symbol: '♣', red: false },
  { name: 'Diamonds', symbol: '♦', red: true },
];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const els = {
  bankroll: document.querySelector('#bankroll'),
  bet: document.querySelector('#bet-display strong'),
  dealerCards: document.querySelector('#dealer-cards'),
  playerCards: document.querySelector('#player-cards'),
  dealerScore: document.querySelector('#dealer-score'),
  playerScore: document.querySelector('#player-score'),
  status: document.querySelector('#status'),
  resultBanner: document.querySelector('#result-banner'),
  resultText: document.querySelector('#result-text'),
  deal: document.querySelector('#deal'),
  hit: document.querySelector('#hit'),
  stand: document.querySelector('#stand'),
  clearBet: document.querySelector('#clear-bet'),
  newRound: document.querySelector('#new-round'),
  toast: document.querySelector('#toast'),
};

let deck = [];
let player = [];
let dealer = [];
let bankroll = 1000;
let bet = 0;
let phase = 'betting';

function makeDeck() {
  const cards = [];
  for (const suit of suits) {
    for (const rank of ranks) cards.push({ rank, suit });
  }
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function handTotal(hand) {
  let total = 0;
  let aces = 0;
  for (const card of hand) {
    if (card.rank === 'A') { total += 11; aces++; }
    else total += ['J', 'Q', 'K'].includes(card.rank) ? 10 : Number(card.rank);
  }
  while (total > 21 && aces) { total -= 10; aces--; }
  return total;
}

function cardMarkup(card, hidden = false, index = 0, total = 1) {
  if (hidden) return '<div class="card back"><div class="card-back-mark"></div></div>';
  const angle = total === 1 ? 0 : (index - (total - 1) / 2) * 3;
  const lift = Math.abs(index - (total - 1) / 2) * -1;
  return `<div class="card ${card.suit.red ? 'red' : ''}" style="--angle:${angle}deg;--lift:${lift}px">
    <span class="card-rank">${card.rank}</span>
    <span class="card-pips">${card.suit.symbol}</span>
    <span class="card-suit">${card.suit.symbol}</span>
  </div>`;
}

function render() {
  els.bankroll.textContent = `$${bankroll.toLocaleString()}`;
  els.bet.textContent = `$${bet}`;
  els.playerCards.innerHTML = player.map((card, i) => cardMarkup(card, false, i, player.length)).join('');
  els.dealerCards.innerHTML = dealer.map((card, i) => {
    const hidden = i === 1 && phase === 'player';
    return cardMarkup(card, hidden, i, dealer.length);
  }).join('');

  els.playerScore.textContent = player.length ? handTotal(player) : '—';
  if (!dealer.length) els.dealerScore.textContent = '—';
  else if (phase === 'player') els.dealerScore.textContent = `${handTotal([dealer[0]])} + ?`;
  else els.dealerScore.textContent = handTotal(dealer);
}

function setControls() {
  els.hit.disabled = phase !== 'player';
  els.stand.disabled = phase !== 'player';
  els.deal.disabled = phase !== 'betting' || bet === 0;
  els.clearBet.disabled = phase !== 'betting' || bet === 0;
  els.newRound.disabled = phase !== 'finished';
  document.querySelectorAll('[data-bet]').forEach(button => {
    button.disabled = phase !== 'betting';
  });
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => els.toast.classList.remove('show'), 1800);
}

function addChip(amount) {
  if (phase !== 'betting') return;
  if (amount > bankroll - bet) {
    toast('Not enough bankroll');
    return;
  }
  bet += amount;
  render();
  setControls();
}

function clearBet() {
  if (phase !== 'betting') return;
  bet = 0;
  render();
  setControls();
}

function deal() {
  if (phase !== 'betting' || bet === 0) {
    toast('Place a bet first');
    return;
  }
  bankroll -= bet;
  deck = makeDeck();
  player = [deck.pop(), deck.pop()];
  dealer = [deck.pop(), deck.pop()];
  phase = 'player';
  els.status.textContent = 'YOUR MOVE';
  els.resultBanner.className = 'result-banner';
  els.resultText.textContent = '—';
  render();
  setControls();

  const playerNatural = handTotal(player) === 21;
  const dealerNatural = handTotal(dealer) === 21;
  if (playerNatural || dealerNatural) revealAndFinish();
}

function hit() {
  if (phase !== 'player') return;
  player.push(deck.pop());
  render();
  const total = handTotal(player);
  if (total > 21) {
    els.status.textContent = 'BUST · DEALER WINS';
    finish(false);
  } else if (total === 21) {
    stand();
  }
}

function stand() {
  if (phase !== 'player') return;
  phase = 'dealer';
  els.status.textContent = 'DEALER PLAYING';
  render();
  setControls();

  const dealerStep = () => {
    if (handTotal(dealer) < 17) {
      dealer.push(deck.pop());
      render();
      setTimeout(dealerStep, 420);
    } else {
      revealAndFinish();
    }
  };
  setTimeout(dealerStep, 420);
}

function revealAndFinish() {
  phase = 'dealer';
  render();
  setControls();
  setTimeout(() => {
    const playerTotal = handTotal(player);
    const dealerTotal = handTotal(dealer);
    let result;
    let win = false;

    if (playerTotal > 21) result = 'BUST · DEALER WINS';
    else if (dealerTotal > 21) result = 'DEALER BUST · YOU WIN';
    else if (playerTotal === 21 && player.length === 2 && !(dealerTotal === 21 && dealer.length === 2)) {
      result = 'BLACKJACK · YOU WIN';
      bankroll += bet * 2.5;
      win = true;
    } else if (playerTotal === dealerTotal) {
      result = 'PUSH · TIE';
      bankroll += bet;
    } else if (playerTotal > dealerTotal) result = 'YOU WIN';
    else result = 'DEALER WINS';

    if (win) return finishResult(result, true);
    if (playerTotal <= 21 && dealerTotal > 21) bankroll += bet * 2;
    else if (playerTotal === dealerTotal && playerTotal <= 21) bankroll += bet;
    else if (playerTotal > dealerTotal && playerTotal <= 21) bankroll += bet * 2;
    finishResult(result, false);
  }, 420);
}

function finish(playerWin) {
  if (playerWin) {
    bankroll += bet * 2;
  }
  finishResult(playerWin ? 'YOU WIN' : 'BUST · DEALER WINS', playerWin);
}

function finishResult(result, playerWin) {
  els.status.textContent = 'ROUND COMPLETE';
  els.resultText.textContent = result;
  els.resultBanner.className = 'result-banner show ' + (result.includes('PUSH') ? 'push' : (result.includes('YOU WIN') || result.includes('BLACKJACK')) ? 'player' : 'dealer');
  phase = 'finished';
  bet = 0;
  render();
  setControls();
  toast(result);
  if (bankroll <= 0) {
    els.status.textContent = 'OUT OF CHIPS';
    els.resultText.textContent = 'RESET TO PLAY AGAIN';
    els.resultBanner.className = 'result-banner show dealer';
  }
}

function newRound() {
  if (phase !== 'finished') return;
  if (bankroll <= 0) bankroll = 1000;
  player = [];
  dealer = [];
  bet = 0;
  phase = 'betting';
  els.status.textContent = 'PLACE YOUR BET';
  els.resultBanner.className = 'result-banner';
  els.resultText.textContent = '—';
  render();
  setControls();
}

document.querySelectorAll('[data-bet]').forEach(button => {
  button.addEventListener('click', () => addChip(Number(button.dataset.bet)));
});
els.deal.addEventListener('click', deal);
els.hit.addEventListener('click', hit);
els.stand.addEventListener('click', stand);
els.clearBet.addEventListener('click', clearBet);
els.newRound.addEventListener('click', newRound);

document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() === 'h') hit();
  if (event.key.toLowerCase() === 's') stand();
  if (event.key.toLowerCase() === 'r') newRound();
});

render();
setControls();
