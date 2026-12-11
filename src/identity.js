// Who is using this phone (or browser tab). A POC stand-in for real login:
// each phone picks one of the invited members.
//
// The choice is kept per tab (sessionStorage), so 3 tabs on one laptop can be 3 different
// people. It's also saved in localStorage, so a phone remembers it when the tab is reopened.

import { ref } from 'vue';

const KEY = 'poof-poc-member';
const EMPTY = { id: '', name: '' };

function stores() {
  const list = [];
  try { list.push(window.sessionStorage); } catch { /* storage blocked */ }
  try { list.push(window.localStorage); } catch { /* storage blocked */ }
  return list;
}

function load() {
  for (const store of stores()) {
    try {
      const saved = JSON.parse(store.getItem(KEY));
      if (saved?.id) return saved;
    } catch {
      // ignore unreadable values
    }
  }
  return { ...EMPTY };
}

export const member = ref(load());

export function setMember(id, name = '') {
  member.value = { id, name };
  for (const store of stores()) {
    try {
      store.setItem(KEY, JSON.stringify(member.value));
    } catch {
      // Private mode without storage: the choice lasts until the page closes.
    }
  }
}

export function clearMember() {
  setMember('', '');
}
