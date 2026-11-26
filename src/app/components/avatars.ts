/**
 * Avatares por sección (24 cada una = cuadrícula de 6 × 4 en el celular).
 * Solo emojis de Unicode 12 o anteriores, para que se vean en iPhone con iOS 15+.
 */
export interface AvatarSection {
  id: string;
  label: string;
  icon: string;
  avatars: string[];
}

export const AVATAR_SECTIONS: AvatarSection[] = [
  {
    id: 'animales',
    label: 'Animales',
    icon: '🐶',
    avatars: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮',
      '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🦆', '🦅', '🦉', '🐺', '🐴', '🦄'],
  },
  {
    id: 'fauna',
    label: 'Fauna',
    icon: '🐬',
    avatars: ['🐝', '🐛', '🦋', '🐌', '🐞', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑',
      '🦀', '🐠', '🐬', '🐳', '🦈', '🐊', '🦓', '🦍', '🐘', '🦒', '🦜', '🦢'],
  },
  {
    id: 'personajes',
    label: 'Personajes',
    icon: '😎',
    avatars: ['😀', '😎', '🤓', '🤠', '🥳', '😇', '🤩', '😺', '🤖', '👽', '👾', '👻',
      '🤡', '🎃', '💀', '🦸', '🦹', '🧙', '🧛', '🧜', '🧚', '🧞', '🧟', '🎅'],
  },
  {
    id: 'comida',
    label: 'Comida',
    icon: '🍕',
    avatars: ['🍕', '🍔', '🌮', '🌯', '🍟', '🌭', '🍿', '🍩', '🍪', '🎂', '🍰', '🧁',
      '🍫', '🍭', '🍦', '🍉', '🍓', '🍒', '🍍', '🥑', '🥥', '🍌', '🍎', '☕'],
  },
  {
    id: 'juegos',
    label: 'Deportes',
    icon: '⚽',
    avatars: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🥊', '🥋',
      '⛳', '🏆', '🥇', '🎯', '🎮', '🎲', '🧩', '🎳', '🛹', '🏄', '🚴', '🏅'],
  },
  {
    id: 'universo',
    label: 'Universo',
    icon: '🚀',
    avatars: ['🚀', '🛸', '🌟', '⭐', '🌈', '🔥', '⚡', '🌙', '🌍', '🌵', '🌴', '🌻',
      '🌸', '🍀', '🍁', '💎', '👑', '🎸', '🎧', '🎨', '📚', '💡', '🎁', '🔮'],
  },
];
