import type { LucideIcon } from 'lucide-react'
import {
  Anchor, Apple, BedDouble, Bell, Bird, BookOpen, Bomb, Brain, Building2, Cake, Camera, Car, Castle, Cat, Cherry,
  Clock, Cloud, CloudLightning, CloudRain, Coffee, Compass, Crown, Diamond, Disc3, Dog, DollarSign, DoorOpen, Droplet,
  Droplets, Eye, Feather, Fish, Flag, Flame, Flower2, Footprints, Gem, Ghost, Gift, Globe, Guitar, Hand, Headphones,
  Heart, HeartCrack, Home, Hourglass, Infinity as InfinityIcon, Key, Leaf, Lightbulb, Lock, Mail, Map, MapPin,
  MessageCircle, Mic, Moon, MoonStar, Mountain, Music, Orbit, PartyPopper, Phone, Plane, Radio, Rainbow, Rocket, Rose,
  Route, Sailboat, Shield, Shirt, Skull, Smartphone, Smile, Snowflake, Sparkles, Sprout, Star, Sun, Sunrise, Sunset,
  Sword, Target, Timer, TrainFront, TreePine, Trophy, Tv, Umbrella, User, Users, Waves, Wind, Wine, Zap, Gamepad2, Baby,
  Pizza, Beer, Watch, Glasses, Wallet, Banknote
} from 'lucide-react'

/** Word → icon dictionary used by the "Visual" styles and Branches. */
const MAP: Record<string, LucideIcon> = {}
function add(icon: LucideIcon, ...words: string[]): void {
  for (const w of words) MAP[w] = icon
}

add(Flame, 'fire', 'flame', 'flames', 'burn', 'burning', 'burned', 'burnt', 'blaze', 'hot', 'heat', 'lit', 'smoke')
add(Waves, 'water', 'ocean', 'sea', 'wave', 'waves', 'river', 'tide', 'swim', 'shore', 'beach', 'lake')
add(Droplet, 'drop', 'drip', 'wet')
add(Droplets, 'tear', 'tears', 'cry', 'crying', 'cried')
add(Moon, 'moon', 'moonlight', 'midnight', 'lunar')
add(MoonStar, 'night', 'nights', 'tonight', 'dark', 'darkness')
add(Star, 'star', 'stars', 'gold', 'golden', 'shine', 'shining', 'famous', 'wish')
add(Sparkles, 'magic', 'sparkle', 'glitter', 'dream', 'dreams', 'dreaming', 'heaven', 'angel', 'angels', 'miracle')
add(Sun, 'sun', 'sunshine', 'light', 'bright', 'day', 'summer', 'morning', 'daylight')
add(Sunrise, 'sunrise', 'dawn', 'rise', 'wake', 'awake')
add(Sunset, 'sunset', 'dusk', 'evening')
add(Heart, 'heart', 'hearts', 'love', 'loved', 'lover', 'loving', 'kiss', 'baby', 'darling', 'babe')
add(HeartCrack, 'broken', 'heartbreak', 'break', 'breaking')
add(Clock, 'clock', 'time', 'hour', 'hours', 'minute', 'minutes', 'late', 'o’clock')
add(Hourglass, 'forever', 'wait', 'waiting', 'waited', 'slow', 'slows')
add(Timer, 'second', 'seconds', 'countdown')
add(Building2, 'city', 'town', 'street', 'streets', 'downtown', 'building', 'tower')
add(Home, 'home', 'house', 'room', 'bed', 'stay')
add(Car, 'car', 'drive', 'driving', 'drove', 'ride', 'riding', 'cars')
add(Route, 'road', 'roads', 'highway', 'way', 'path', 'miles', 'journey')
add(CloudRain, 'rain', 'raining', 'rainy', 'storm', 'pour')
add(CloudLightning, 'thunder', 'lightning')
add(Cloud, 'cloud', 'clouds', 'sky', 'skies', 'air', 'above')
add(Wind, 'wind', 'breeze', 'breathe', 'breath', 'blow')
add(Snowflake, 'snow', 'cold', 'ice', 'frozen', 'winter', 'freeze')
add(Music, 'music', 'song', 'songs', 'melody', 'beat', 'rhythm', 'sound', 'tune')
add(Mic, 'sing', 'singing', 'sang', 'voice', 'mic', 'microphone')
add(Headphones, 'listen', 'listening', 'headphones')
add(Radio, 'radio')
add(Guitar, 'guitar', 'band', 'rock')
add(Disc3, 'record', 'vinyl', 'spin', 'spinning')
add(Footprints, 'run', 'running', 'ran', 'walk', 'walking', 'step', 'steps', 'dance', 'dancing', 'chase', 'follow')
add(Phone, 'call', 'calling', 'called', 'phone', 'ring')
add(Smartphone, 'text', 'texts', 'message')
add(MessageCircle, 'talk', 'talking', 'say', 'said', 'words', 'tell')
add(Mail, 'letter', 'mail', 'send', 'sent')
add(Eye, 'eye', 'eyes', 'see', 'seeing', 'look', 'looking', 'watch', 'stare')
add(Brain, 'mind', 'head', 'think', 'thinking', 'thought', 'thoughts', 'remember', 'memory')
add(Ghost, 'ghost', 'ghosts', 'haunt', 'haunted')
add(Skull, 'dead', 'death', 'die', 'dying', 'kill')
add(BedDouble, 'sleep', 'sleeping', 'asleep', 'tired')
add(Coffee, 'coffee', 'cup')
add(Wine, 'wine', 'drink', 'drinking', 'drunk', 'toast', 'glass')
add(Beer, 'beer', 'bar')
add(PartyPopper, 'party', 'celebrate', 'club')
add(Smile, 'smile', 'smiling', 'happy', 'laugh', 'laughing', 'joy')
add(Zap, 'electric', 'shock', 'power', 'energy', 'spark')
add(Plane, 'fly', 'flying', 'flight', 'plane', 'away')
add(Rocket, 'rocket', 'launch', 'space', 'rocketship')
add(Orbit, 'planet', 'planets', 'universe', 'galaxy', 'orbit')
add(Globe, 'world', 'earth', 'everywhere', 'globe')
add(Sailboat, 'boat', 'sail', 'ship', 'sailing')
add(Anchor, 'anchor', 'harbor', 'port')
add(TrainFront, 'train', 'station', 'subway')
add(Camera, 'photo', 'picture', 'camera', 'flash')
add(Gift, 'gift', 'present', 'birthday')
add(Cake, 'cake', 'sweet', 'sugar')
add(Crown, 'king', 'queen', 'crown', 'royal', 'throne', 'prince', 'princess')
add(Gem, 'diamond', 'diamonds', 'jewel', 'gems')
add(Diamond, 'rare')
add(DollarSign, 'money', 'cash', 'rich', 'dollar', 'dollars', 'paid', 'pay')
add(Banknote, 'bills', 'bands')
add(Wallet, 'wallet', 'broke')
add(Key, 'key', 'keys', 'secret', 'secrets')
add(Lock, 'lock', 'locked', 'safe')
add(DoorOpen, 'door', 'doors', 'open', 'leave', 'leaving', 'gone', 'exit')
add(BookOpen, 'book', 'story', 'page', 'pages', 'read', 'chapter')
add(Feather, 'feather', 'free', 'freedom', 'light-weight')
add(Bird, 'bird', 'birds', 'wings', 'wing')
add(Flower2, 'flower', 'flowers', 'bloom', 'garden', 'spring')
add(Rose, 'rose', 'roses', 'petals')
add(Leaf, 'leaf', 'leaves', 'green', 'autumn', 'fall')
add(Sprout, 'grow', 'growing', 'seed', 'roots')
add(TreePine, 'tree', 'trees', 'forest', 'woods')
add(Mountain, 'mountain', 'mountains', 'hill', 'hills', 'high', 'top', 'climb')
add(Rainbow, 'rainbow', 'colors', 'colours', 'color', 'colour')
add(Umbrella, 'umbrella', 'shelter')
add(Compass, 'lost', 'find', 'found', 'direction', 'north', 'south')
add(Map, 'map', 'maps')
add(MapPin, 'here', 'place', 'there', 'where')
add(Shield, 'protect', 'shield', 'strong', 'brave')
add(Sword, 'fight', 'fighting', 'war', 'battle', 'sword')
add(Target, 'aim', 'target', 'goal')
add(Trophy, 'win', 'winning', 'won', 'champion', 'winner')
add(Flag, 'flag', 'country')
add(Bomb, 'bomb', 'boom', 'explode')
add(Bell, 'bell', 'bells', 'alarm')
add(Hand, 'hand', 'hands', 'hold', 'holding', 'touch')
add(Users, 'friends', 'together', 'everybody', 'everyone', 'people', 'crowd', 'us', 'we')
add(User, 'alone', 'myself', 'lonely')
add(Baby, 'child', 'kid', 'young')
add(InfinityIcon, 'infinity', 'endless', 'always', 'never-ending')
add(Lightbulb, 'idea', 'bulb')
add(Fish, 'fish')
add(Cat, 'cat', 'kitty')
add(Dog, 'dog', 'puppy')
add(Apple, 'apple', 'apples')
add(Cherry, 'cherry', 'cherries')
add(Pizza, 'pizza')
add(Shirt, 'shirt', 'dress', 'clothes')
add(Glasses, 'glasses', 'shades', 'sunglasses')
add(Watch, 'wrist', 'wristwatch')
add(Tv, 'tv', 'television', 'screen')
add(Gamepad2, 'game', 'games', 'play', 'playing')
add(Castle, 'castle', 'kingdom')

export function normalizeWord(w: string): string {
  return w
    .toLowerCase()
    .replace(/[’']/g, '’')
    .replace(/^[^a-z0-9’]+|[^a-z0-9’]+$/g, '')
}

export function iconFor(word: string): LucideIcon | null {
  const n = normalizeWord(word)
  if (!n) return null
  if (MAP[n]) return MAP[n]
  // light stemming
  if (n.endsWith('’s') && MAP[n.slice(0, -2)]) return MAP[n.slice(0, -2)]
  if (n.endsWith('s') && MAP[n.slice(0, -1)]) return MAP[n.slice(0, -1)]
  if (n.endsWith('in’') && MAP[n.slice(0, -1) + 'g']) return MAP[n.slice(0, -1) + 'g']
  return null
}
