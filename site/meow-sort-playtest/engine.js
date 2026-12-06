'use strict';

globalThis.catSortEngine = (() => {
  const capacity = 4;
  const breedOf = cat => cat?.split('|')[0];
  const traitOf = cat => cat?.split('|')[1];
  const pure = (house, breed) => house.length > 0 && house.every(cat => breedOf(cat) === breed);
  const completed = house => house.length === capacity && pure(house, breedOf(house[0])) &&
    house.every(cat => traitOf(cat) !== 'Sleep');
  const won = board => board.houses.every((house, i) => !board.locks[i] && (!house.length || completed(house))) &&
    board.baskets.every(cat => cat === null);

  const initial = level => ({
    houses: level.houses.map(house => [...house]), locks: [...level.locks],
    baskets: Array(5).fill(null), unlocked: 3, moves: 0,
  });
  const copy = board => ({
    ...board, houses: board.houses.map(house => [...house]), locks: [...board.locks], baskets: [...board.baskets],
  });
  const candidates = (board, breed, source) => board.houses.flatMap((house, index) =>
    index !== source && !board.locks[index] && house.length < capacity && breedOf(house.at(-1)) === breed ? [index] : []);
  const vacancies = (board, source) => board.houses.flatMap((house, index) =>
    index !== source && !board.locks[index] && !house.length ? [index] : []);
  const orderBySize = (houses, indices) => indices.sort((a, b) => houses[b].length - houses[a].length);

  function activate(board, cat) {
    const trait = traitOf(cat);
    if (trait === 'Fish') {
      for (const house of board.houses) {
        for (let i = 0; i < house.length; i++) {
          if (traitOf(house[i]) === 'Sleep') house[i] = breedOf(house[i]);
        }
      }
    } else if (trait) {
      board.locks = board.locks.map(lock => lock === trait ? null : lock);
    }
  }

  function play(board, kind, source) {
    const departed = copy(board);
    const { houses, baskets } = departed;
    const routes = [];
    const reactive = [];
    const house = kind === 'house' ? houses[source] : null;
    const cat = house ? house.at(-1) : baskets[source];
    if (!cat || traitOf(cat) === 'Sleep' || (house && (board.locks[source] || completed(house)))) return null;
    const breed = breedOf(cat);
    const emptySlots = baskets.flatMap((item, i) => !item && i < departed.unlocked ? [i] : []);
    const matches = () => orderBySize(houses, candidates(departed, breed, house ? source : undefined));
    if (house) {
      const available = [...matches(), ...vacancies(departed, source)]
        .reduce((sum, i) => sum + capacity - houses[i].length, emptySlots.length);
      const group = [];
      for (let i = house.length - 1; i >= 0 && group.length < available; i--) {
        if (breedOf(house[i]) !== breed || traitOf(house[i]) === 'Sleep') break;
        group.push(house[i]);
      }
      if (!group.length) return null;
      house.splice(-group.length);
      for (const moving of group) activate(departed, moving);
      const destinations = matches().sort((a, b) => Number(pure(houses[b], breed)) - Number(pure(houses[a], breed)));
      for (const target of [...destinations, ...vacancies(departed, source)]) {
        for (let i = houses[target].length; i < capacity && group.length; i++) {
          routes.push({ breed, trait: traitOf(group.shift()), kind, source, targetKind: 'house', target });
        }
      }
      for (const target of emptySlots) {
        if (!group.length) break;
        routes.push({ breed, trait: traitOf(group.shift()), kind, source, targetKind: 'basket', target });
      }
    } else {
      const target = matches()[0] ?? vacancies(departed)[0];
      if (source >= departed.unlocked || target === undefined) return null;
      baskets[source] = null;
      activate(departed, cat);
      routes.push({ breed, trait: traitOf(cat), kind, source, targetKind: 'house', target });
    }
    departed.moves++;
    const arrived = copy(departed);
    for (const route of routes) {
      if (route.targetKind === 'house') arrived.houses[route.target].push(breed);
      else arrived.baskets[route.target] = breed;
    }
    const next = copy(arrived);
    for (let index = 0; index < next.unlocked; index++) {
      const breed = breedOf(next.baskets[index]);
      if (!breed) continue;
      const target = orderBySize(next.houses, candidates(next, breed).filter(i => pure(next.houses[i], breed)))[0];
      if (target === undefined) continue;
      next.houses[target].push(breed);
      next.baskets[index] = null;
      reactive.push({ breed, kind: 'basket', source: index, targetKind: 'house', target });
    }
    return { next, departed, arrived, routes, reactive };
  }

  function options(board) {
    return ['house', 'basket'].flatMap(kind => {
      const length = kind === 'house' ? board.houses.length : board.unlocked;
      return Array.from({ length }, (_, index) => ({ kind, index, move: play(board, kind, index) }))
        .filter(option => option.move);
    });
  }

  function hint(board) {
    const key = state => JSON.stringify([state.houses, state.baskets, state.locks]);
    const seen = new Set([key(board)]);
    const queue = [{ state: board, first: null }];
    for (let i = 0; i < queue.length; i++) {
      const { state, first } = queue[i];
      for (const option of options(state)) {
        const next = option.move.next;
        const nextKey = key(next);
        if (seen.has(nextKey)) continue;
        const start = first ?? option;
        if (won(next)) return start;
        seen.add(nextKey);
        queue.push({ state: next, first: start });
      }
    }
    return null;
  }

  return { initial, play, completed, won, options, hint, breedOf, traitOf };
})();
