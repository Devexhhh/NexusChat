/**
 * Free animated stickers: Google's Noto Animated Emoji (CC BY 4.0), served from
 * fonts.gstatic.com. No API key and no sign-up. https://googlefonts.github.io/noto-emoji-animation/
 */

const BASE = "https://fonts.gstatic.com/s/e/notoemoji/latest";

export interface Sticker {
  code: string;
  emoji: string;
  name: string;
}

export const STICKERS: Sticker[] = [
  ["1f602", "😂", "joy laugh lol tears"],
  ["1f923", "🤣", "rofl rolling laugh"],
  ["1f605", "😅", "sweat smile nervous"],
  ["1f60d", "😍", "heart eyes love"],
  ["1f970", "🥰", "hearts love adore"],
  ["1f618", "😘", "kiss blow"],
  ["1f60e", "😎", "cool sunglasses"],
  ["1f929", "🤩", "star struck wow"],
  ["1f973", "🥳", "party celebrate"],
  ["1f917", "🤗", "hug"],
  ["1f92d", "🤭", "giggle oops"],
  ["1f60f", "😏", "smirk"],
  ["1f607", "😇", "angel innocent"],
  ["1f92a", "🤪", "crazy zany silly"],
  ["1f911", "🤑", "money rich"],
  ["1f914", "🤔", "thinking hmm"],
  ["1f644", "🙄", "eye roll"],
  ["1f62c", "😬", "grimace awkward"],
  ["1f971", "🥱", "yawn bored tired"],
  ["1f634", "😴", "sleep tired zzz"],
  ["1f97a", "🥺", "pleading puppy please"],
  ["1f979", "🥹", "holding tears grateful"],
  ["1f622", "😢", "cry sad"],
  ["1f62d", "😭", "sob crying sad"],
  ["1f621", "😡", "angry mad rage"],
  ["1f631", "😱", "scream shock fear"],
  ["1f92f", "🤯", "mind blown"],
  ["1fae0", "🫠", "melting"],
  ["1f608", "😈", "devil evil"],
  ["1f480", "💀", "skull dead"],
  ["1f47b", "👻", "ghost boo"],
  ["1f440", "👀", "eyes look"],
  ["1f44d", "👍", "thumbs up yes ok"],
  ["1f44f", "👏", "clap applause"],
  ["1f64c", "🙌", "raise hands hooray"],
  ["1f64f", "🙏", "pray thanks please"],
  ["1f44b", "👋", "wave hi hello bye"],
  ["2764_fe0f", "❤️", "heart love"],
  ["1f496", "💖", "sparkling heart"],
  ["1f494", "💔", "broken heart"],
  ["1f525", "🔥", "fire lit hot"],
  ["2728", "✨", "sparkles magic"],
  ["1f4af", "💯", "hundred perfect"],
  ["1f389", "🎉", "tada party"],
  ["1f38a", "🎊", "confetti"],
  ["1f382", "🎂", "birthday cake"],
  ["1f680", "🚀", "rocket launch"],
  ["1f308", "🌈", "rainbow"],
].map(([code, emoji, name]) => ({ code, emoji, name }));

/** Still image for the picker grid (a few KB). */
export const stickerPreview = (code: string) => `${BASE}/${code}/emoji.svg`;
/** Animated image sent in chat. */
export const stickerAnimated = (code: string) => `${BASE}/${code}/512.webp`;
export const isSticker = (url: string) => url.startsWith(`${BASE}/`);
