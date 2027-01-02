// 600 title templates and the extra Google Fonts they use.
import type { TextColorId, TextStyleId, TextTemplate } from './timelineEngine.ts'

export const EXTRA_FONTS = `Anton|Montserrat|Poppins|Archivo Black|Alfa Slab One|Russo One|Bungee|Bungee Shade|Bungee Inline|Black Ops One|Teko|Fjalla One|Righteous|Fredoka|Baloo 2|Lilita One|Luckiest Guy|Bangers|Chewy|Sniglet|Titan One|Bowlby One|Bowlby One SC|Passion One|Patua One|Paytone One|Changa One|Squada One|Staatliches|League Gothic|Big Shoulders Display|Barlow Condensed|Saira Condensed|Roboto Condensed|Pathway Gothic One|Antonio|Six Caps|Big Shoulders Stencil Display|Abril Fatface|DM Serif Display|Cinzel Decorative|Cormorant Garamond|EB Garamond|Libre Baskerville|Lora|Merriweather|Bodoni Moda|Prata|Yeseva One|Rozha One|Fraunces|Unna|Old Standard TT|Marcellus|Forum|Italiana|Lobster|Lobster Two|Pacifico|Dancing Script|Great Vibes|Sacramento|Satisfy|Caveat|Kaushan Script|Courgette|Allura|Alex Brush|Parisienne|Tangerine|Yellowtail|Damion|Cookie|Mr Dafoe|Mrs Saint Delafield|Pinyon Script|Italianno|Rock Salt|Shadows Into Light|Indie Flower|Patrick Hand|Kalam|Gochi Hand|Reenie Beanie|Covered By Your Grace|Gloria Hallelujah|Amatic SC|Architects Daughter|Nothing You Could Do|Homemade Apple|Just Another Hand|Neucha|Schoolbell|Coming Soon|Sue Ellen Francisco|Pixelify Sans|DotGothic16|Share Tech Mono|Space Mono|Special Elite|Cutive Mono|Major Mono Display|Nova Mono|Audiowide|Michroma|Syncopate|Monoton|Faster One|Wallpoet|Iceland|Iceberg|Aldrich|Quantico|Rajdhani|Exo 2|Chakra Petch|Oxanium|Tourney|Nosifer|Creepster|Eater|Butcherman|Metal Mania|New Rocker|Pirata One|UnifrakturMaguntia|MedievalSharp|Uncial Antiqua|IM Fell English|Rye|Ewert|Sancreek|Smokum|Limelight|Fascinate|Fascinate Inline|Poiret One|Megrim|Codystar|Shrikhand|Bubblegum Sans|Modak|Rubik Mono One|Rubik Wet Paint|Rubik Moonrocks|Frijole|Ultra|Graduate|Roboto|Open Sans|Lato|Raleway|Nunito|Quicksand|Rubik|Barlow|League Spartan|Outfit|Sora|Manrope|Urbanist|Work Sans|Josefin Sans|Comfortaa|Kanit|Prompt|Unbounded|Lexend Mega|Dela Gothic One|Racing Sans One|Climate Crisis|Honk|Nabla|Tenor Sans|Federo|Grand Hotel|Caveat Brush|Handlee|Rubik Bubbles|Rubik Glitch Pop|Rubik Dirt|Rubik Burned|Rubik Iso|Rubik Puddles|Rubik Beastly|Boogaloo|Grenze Gotisch|Freckle Face|Jolly Lodger|Henny Penny|Jersey 10|Tiny5|Micro 5|JetBrains Mono|Fira Code|DM Mono|Saira Stencil One|Stardos Stencil|Allerta Stencil|Sirin Stencil|Londrina Outline|Londrina Solid|Londrina Shadow|Monofett|Vast Shadow|Chango|Rampart One|Train One|Reggae One|RocknRoll One|Yusei Magic|Mochiy Pop One|Bagel Fat One|Gluten|Darumadrop One|Rowdies|Kavoon|Galindo|Spicy Rice|Ranchers|Fugaz One|Carter One|Sigmar One|Sigmar|Gravitas One|Holtwood One SC|Diplomata|Diplomata SC|Plaster|Nova Square|Geostar|Geostar Fill|Zen Tokyo Zoo|Kumar One|Kumar One Outline|Bungee Outline|Bungee Hairline|Sixtyfour|Workbench|Jacquard 24|Jacquard 12|Kalnia|Emilys Candy|Mystery Quest|Griffy|Trade Winds|Jim Nightshade|Astloch|Fondamento|Quintessential|Almendra Display|Lovers Quarrel|Rouge Script|Herr Von Muellerhoff|Monsieur La Doulaise|Petit Formal Script|Niconne|Leckerli One|Norican|Merienda|Delius|Gaegu|Hi Melody|Sunshiney|Walter Turncoat|Rancho|Marck Script|Bad Script|Nanum Pen Script|Zeyada|Dawning of a New Day|La Belle Aurore|Waiting for the Sunrise|Annie Use Your Telescope|Mansalva|Finger Paint|Slackey|Knewave|Seaweed Script|Oleo Script|Pangolin|Itim|Mitr|Concert One|Varela Round|Jost|Figtree|Plus Jakarta Sans|DM Sans|Space Grotesk|Bricolage Grotesque|Red Hat Display|Archivo Narrow|Grenze|IM Fell DW Pica|IM Fell Double Pica SC|Germania One|Metamorphous|Almendra|Almendra SC|Texturina|Eagle Lake|Kings|Cormorant Unicase|Amarante|Caesar Dressing|Lacquer|Cormorant|Cormorant Infant|Cormorant Upright|Instrument Serif|Playfair Display SC|Bellefair|Gilda Display|Marcellus SC|Julius Sans One|Josefin Slab|Viaoda Libre|Bellota|Bentham|Rosarivo|Della Respira|Ovo|Belleza|Antic Didone|Libre Caslon Display|Young Serif|Gloock|Petrona|Corinthia|Imperial Script|Birthstone|WindSong|Ephesis|Ms Madi|Luxurious Script|Whisper|Beau Rivage|Style Script|Updock|Bonheur Royale|Licorice|Meddon`.split('|')

/** Categories for the font picker. */
export const FONT_GROUPS: Record<string, string[]> = {
  'Gothic & dark': 'UnifrakturMaguntia|Pirata One|New Rocker|Grenze Gotisch|Grenze|MedievalSharp|Uncial Antiqua|IM Fell English|IM Fell DW Pica|IM Fell Double Pica SC|Germania One|Metamorphous|Almendra|Almendra SC|Almendra Display|Texturina|Astloch|Jim Nightshade|Eagle Lake|Kings|Cinzel Decorative|Cinzel|Cormorant Unicase|Amarante|Caesar Dressing|Fondamento|Quintessential|Mystery Quest|Griffy|Nosifer|Creepster|Eater|Butcherman|Metal Mania|Lacquer|Frijole|Jolly Lodger|Trade Winds'.split('|'),
  'Aesthetic serif & thin': 'Cormorant|Cormorant Garamond|Cormorant Infant|Cormorant Upright|Instrument Serif|Playfair Display|Playfair Display SC|Bodoni Moda|Italiana|Bellefair|Gilda Display|Prata|Marcellus|Marcellus SC|Forum|Tenor Sans|Julius Sans One|Josefin Slab|Poiret One|Viaoda Libre|Bellota|Bentham|Rosarivo|Della Respira|Ovo|Belleza|Antic Didone|Libre Caslon Display|Young Serif|Gloock|Petrona|Fraunces|DM Serif Display|Yeseva One|EB Garamond|Libre Baskerville|Kalnia|Megrim'.split('|'),
  'Script & cursive': 'Great Vibes|Dancing Script|Sacramento|Pinyon Script|Allura|Alex Brush|Parisienne|Tangerine|Italianno|Corinthia|Imperial Script|Birthstone|WindSong|Ephesis|Ms Madi|Luxurious Script|Whisper|Beau Rivage|Style Script|Updock|Bonheur Royale|Licorice|Meddon|Mrs Saint Delafield|Monsieur La Doulaise|Herr Von Muellerhoff|Lovers Quarrel|Rouge Script|Petit Formal Script|Mr Dafoe|Satisfy|Yellowtail|Lobster|Lobster Two|Pacifico|Niconne|Norican'.split('|'),
  'Handwritten': 'Caveat|Shadows Into Light|Indie Flower|Patrick Hand|Kalam|Reenie Beanie|Rock Salt|Homemade Apple|Nothing You Could Do|La Belle Aurore|Dawning of a New Day|Waiting for the Sunrise|Zeyada|Gochi Hand|Amatic SC|Gloria Hallelujah|Covered By Your Grace|Permanent Marker|Nanum Pen Script|Marck Script'.split('|'),
  'Pixel, tech & Y2K': 'VT323|Press Start 2P|Silkscreen|Pixelify Sans|DotGothic16|Jersey 10|Tiny5|Micro 5|Jacquard 12|Jacquard 24|Sixtyfour|Workbench|Orbitron|Audiowide|Michroma|Syncopate|Share Tech Mono|Major Mono Display|Wallpoet|Iceland|Zen Tokyo Zoo'.split('|'),
  'Retro & vintage': 'Monoton|Limelight|Rye|Ewert|Sancreek|Smokum|Shrikhand|Fascinate|Fascinate Inline|Abril Fatface|Righteous|Special Elite|Nabla|Honk|Bungee Shade|Rampart One|Diplomata|Vast Shadow|Monofett'.split('|'),
}

const THEMES: Record<string, string> = {
  Hooks: 'WAIT FOR IT|WATCH THIS|NO WAY|HEAR ME OUT|STOP SCROLLING|PLOT TWIST|YOU WONT BELIEVE|THE TRUTH IS|NOBODY TELLS YOU|LISTEN UP|TRUST ME|BIG NEWS|DONT BLINK|REAL TALK|STORY TIME|HERE WE GO|OKAY BUT|UNPOPULAR OPINION|THIS CHANGED EVERYTHING|BEFORE YOU GO|POV|NOT CLICKBAIT|ONE THING|HOT TAKE',
  Vlog: 'DAY IN MY LIFE|GET READY WITH ME|COME WITH ME|WEEKEND DUMP|MORNING ROUTINE|NIGHT ROUTINE|VLOG 01|LATELY|A LITTLE UPDATE|SPEND THE DAY|ROOM TOUR|WHAT I EAT|STUDY WITH ME|PACKING UP|HOME AGAIN|SEE YOU SOON|COFFEE FIRST|RUNNING ERRANDS|SLOW SUNDAY|NEW HAUL|MOVING DAY|RESET DAY|CATCH UP|OUT AND ABOUT',
  Retro: 'PLAY|REC|BE KIND REWIND|SIDE A|SIDE B|HOME VIDEO|SUMMER 1998|TAPE 03|TRACKING|DO NOT ERASE|FAMILY ARCHIVE|CH 03|STAND BY|LIVE FROM 1987|RENTAL|END OF TAPE|PAUSE|REWIND|FAST FORWARD|EJECT|VOL. 1|INSERT TAPE|CAMCORDER DAYS|COPY OF A COPY',
  Y2K: 'OMG|XOXO|BRB|SO 2003|CYBER BABE|DOWNLOADING|NEW MESSAGE|AWAY STATUS|ICONIC|GLITTER ERA|DIAL UP|MY PAGE|TOP 8|LOL OK|FLIP PHONE|FOREVER|WHATEVER|AS IF|BFF|TEXT ME|MOOD RING|BUTTERFLY CLIPS|LOW RISE|PIXEL PRINCESS',
  Cinema: 'CHAPTER ONE|PROLOGUE|THE END|TO BE CONTINUED|A FILM BY ME|ACT II|MEANWHILE|YEARS LATER|FADE IN|BASED ON A TRUE STORY|DIRECTORS CUT|COMING SOON|INTERMISSION|THE BEGINNING|EPILOGUE|ROLL CREDITS|ACT I|ACT III|FLASHBACK|ONE NIGHT ONLY|STARRING YOU|FINAL CUT|SCENE 24|THE SEQUEL',
  Horror: 'DONT LOOK|FOUND FOOTAGE|IT FOLLOWS YOU|RUN|WHO IS THERE|NIGHT 3|MISSING|TURN IT OFF|BEHIND YOU|NO SIGNAL|THE BASEMENT|3:33 AM|HELP|DO NOT ENTER|IT KNOWS|LAST RECORDING|STAY QUIET|SHE IS HERE|THE ATTIC|LOCK THE DOOR|DAY 13|DO YOU HEAR IT|TAPE FOUND|TOO LATE',
  Gaming: 'GAME OVER|LEVEL UP|NEW RECORD|BOSS FIGHT|PRESS START|K.O.|RESPAWN|CLUTCH|GG|COMBO X10|LOADING|HIGH SCORE|PLAYER ONE|VICTORY|DEFEAT|CONTINUE?|QUEST COMPLETE|LOW HP|SAVE POINT|NEW SKIN|FINAL BOSS|ONE LIFE LEFT|SPEEDRUN|ACHIEVEMENT',
  Sport: 'MATCH DAY|FINAL SCORE|GOAL!|HIGHLIGHTS|GAME ON|NO DAYS OFF|BEAST MODE|HALF TIME|CHAMPIONS|LAST SHOT|WARM UP|NEW PB|ROUND 1|TEAM FIRST|COMEBACK|FULL SEND|TRAINING DAY|OVERTIME|GAME DAY FIT|THE REMATCH|UNDERDOGS|FINISH STRONG|MVP|PLAYOFFS',
  Travel: 'WANDERLUST|POSTCARD FROM|ON THE ROAD|BOARDING NOW|DAY ONE|HIDDEN GEM|ROAD TRIP|GOLDEN HOUR|OUT OF OFFICE|TAKE ME BACK|NEW CITY|BEACH DAY|MOUNTAIN AIR|LAST STOP|LOCAL EATS|ARRIVED|WINDOW SEAT|PASSPORT READY|ISLAND TIME|NIGHT TRAIN|CHECK IN|SCENIC ROUTE|SOUVENIRS|HOMEWARD',
  Food: 'RECIPE|TASTE TEST|SO GOOD|FRESH BATCH|CHEF MODE|STEP ONE|INGREDIENTS|STREET FOOD|SWEET TOOTH|SPICY!|MUKBANG|FIRST BITE|HOMEMADE|BRUNCH CLUB|10 OUT OF 10|ENJOY|DINNER TIME|SECOND HELPING|CRUNCH CHECK|SECRET SAUCE|FOOD TOUR|BAKE DAY|MIDNIGHT SNACK|YUM',
  Music: 'NOW PLAYING|NEW SINGLE|LIVE SET|TURN IT UP|ON REPEAT|TRACK 01|THE REMIX|ENCORE|SOUND ON|MIXTAPE|WORLD TOUR|BACKSTAGE|DROP INCOMING|UNPLUGGED|B SIDE|OUT NOW|HEADPHONES ON|FIRST LISTEN|COVER SONG|THE BRIDGE|JAM SESSION|VINYL NIGHT|SOUNDCHECK|PLAYLIST',
  Love: 'MY PERSON|YOU AND ME|DATE NIGHT|CRUSH|ALWAYS|SOFT LAUNCH|HARD LAUNCH|LOVE LETTER|US|SWEETHEART|ANNIVERSARY|I DO|BE MINE|HOLD ME|STILL YOU|MISS YOU|FAVORITE HUMAN|BUTTERFLIES|FIRST DATE|COME HOME|JUST US|GROW OLD|SAY YES|YOURS',
  Party: 'HAPPY BIRTHDAY|CHEERS|LETS PARTY|SURPRISE!|NIGHT OUT|NEW YEAR 2027|AFTER PARTY|SQUAD|DANCE FLOOR|CONFETTI|SWEET 16|CONGRATS|GRAD DAY|ONE MORE|LAST CALL|BEST NIGHT|LEVEL 21|TOAST TIME|DRESS CODE|DJ SET|PHOTO BOOTH|CAKE TIME|WE MADE IT|ENCORE NIGHT',
  Moody: '2AM THOUGHTS|IN MY HEAD|SOME DAYS|QUIET|DRIFTING|BLUE HOUR|RAINY DAY|FADING|REMEMBER THIS|SLOW DOWN|ALONE TIME|NOSTALGIA|HAZE|AFTERGLOW|STILLNESS|GONE|UNSENT|HALF ASLEEP|FAR AWAY|GREY SKIES|OLD SOUL|LET IT BE QUIET|ECHOES|SOMEDAY',
  Meme: 'BRUH|SUS|NOT ME DOING THIS|EMOTIONAL DAMAGE|SKILL ISSUE|BIG YIKES|CAUGHT IN 4K|MAIN CHARACTER|DELULU|THE AUDACITY|SEND HELP|I CANT|VIBE CHECK|OH NO|SHEESH|ANYWAYS|BESTIE|LOWKEY|HIGHKEY|RENT FREE|NO THOUGHTS|IT BE LIKE THAT|PLEASE EXPLAIN|RIP',
  News: 'BREAKING|LIVE|EXCLUSIVE|THIS JUST IN|SPECIAL REPORT|WEATHER ALERT|HEADLINES|UPDATE|INTERVIEW|ON SCENE|DEVELOPING|TONIGHT|CHANNEL 7|BULLETIN|OFF AIR|REPLAY|JUST CONFIRMED|FIELD REPORT|TOP STORY|AT ELEVEN|COMING UP|EYEWITNESS|FLASH|SIGN OFF',
  Tutorial: 'HOW TO|STEP 1|STEP 2|STEP 3|PRO TIP|BEFORE|AFTER|THE SECRET|COMMON MISTAKE|DO THIS|NOT THAT|RESULTS|SAVE THIS|FULL GUIDE|QUICK HACK|DONE|YOU WILL NEED|STEP 4|STEP 5|WATCH CLOSELY|TRY THIS|EASY MODE|RECAP|FINAL TOUCH',
  Outro: 'SUBSCRIBE|FOLLOW FOR MORE|LIKE AND SHARE|PART 2?|COMMENT BELOW|LINK IN BIO|THANKS FOR WATCHING|BYE!|NEXT WEEK|TURN ON ALERTS|TAG A FRIEND|WATCH NEXT|STAY TUNED|SEE YA|CREDITS|FIN|SHARE THIS|SAVE FOR LATER|MORE SOON|LATER!|DROP A HEART|YOUR TURN|CATCH YOU LATER|THE END FOR NOW',
  Promo: 'SALE|NEW DROP|LIMITED|50% OFF|SHOP NOW|RESTOCKED|SOLD OUT|FREE SHIPPING|LAUNCH DAY|PREORDER|MUST HAVE|ONLY TODAY|GIVEAWAY|WINNER|JUST IN|LAST CHANCE|BUNDLE DEAL|FLASH SALE|EARLY ACCESS|BACK IN STOCK|NEW SEASON|ORDER TODAY|BEST SELLER|USE THE CODE',
  Seasons: 'HELLO SPRING|SUMMER NIGHTS|AUTUMN LEAVES|FIRST SNOW|HOLIDAY MODE|SPOOKY SEASON|SUNNY SIDE|COZY SEASON|FIREWORKS|BLOOM|HEATWAVE|SWEATER WEATHER|WINTER BREAK|FESTIVE|MONSOON|NEW CHAPTER|APRIL SHOWERS|POOL DAY|PUMPKIN PATCH|FROSTY|COCOA TIME|PICNIC WEATHER|LONG DAYS|NEW LEAVES',
  Cyber: 'SYSTEM ONLINE|ACCESS DENIED|SIGNAL LOST|DECRYPTING|NEON CITY|OVERRIDE|GLITCH|UPLINK|PROTOCOL 9|REBOOT|VIRTUAL|MAINFRAME|SYNC ERROR|NIGHT DRIVE|FUTURE NOW|END TRANSMISSION|ONLINE|FIREWALL|DATA STREAM|NEURAL LINK|OFFLINE|HOLOGRAM|CORE DUMP|LOG IN',
  School: 'FIRST DAY|EXAM WEEK|CLASS OF 2027|ROLL CALL|LUNCH BREAK|FIELD TRIP|HOMEWORK|FINALS|SNOW DAY|SCIENCE FAIR|LIBRARY HOURS|RECESS|YEARBOOK|PROM NIGHT|DETENTION|SCHOOLS OUT|NEW SEMESTER|GROUP PROJECT|POP QUIZ|DUE TOMORROW|CAMPUS LIFE|DORM TOUR|LAB DAY|CAP AND GOWN',
  Pets: 'GOOD BOY|ZOOMIES|NAP TIME|MEOW|WALKIES|TREAT PLEASE|NEW FRIEND|CAUGHT ME|BEST DOG|CAT LOGIC|PAW PRINTS|SNOOT|FEED ME|TINY BEAST|BATH DAY|WHO DID THIS|SO FLUFFY|BELLY RUBS|VET DAY|SQUIRREL!|FETCH|PURR|HOOMAN|FOREVER HOME',
  Fitness: 'LEG DAY|PUSH DAY|PULL DAY|ONE MORE REP|SWEAT|REST DAY|FORM CHECK|PROGRESS|WEEK 1|SHOW UP|CARDIO|NEW MAX|CORE WORK|STRETCH|LOCKED IN|KEEP GOING|NO EXCUSES|HYDRATE|PRE WORKOUT|SPLIT DAY|MOBILITY|RUN CLUB|COOL DOWN|DAY 100',
  Wild: 'INTO THE WOODS|WILD|CAMPFIRE|TRAIL MIX|SUMMIT|LOST AND FOUND|STARGAZING|DEEP BLUE|SAFARI|RIVER RUN|SUNRISE|OFF GRID|BASE CAMP|FRESH AIR|NORTHBOUND|EXPLORE|WATERFALL|TENT LIFE|FOREST BATH|WILDFLOWERS|THE LOOKOUT|TIDE POOLS|DESERT SKY|FOLLOW THE TRAIL',
}

const COLORS: TextColorId[] = ['white', 'gold', 'cyan', 'magenta', 'green', 'ice', 'amber']
const STYLES: TextStyleId[] = ['shadow', 'outline', 'box', 'glow']
const POSITIONS = ['center', 'top', 'bottom'] as const

export const TITLE_CATEGORIES = Object.keys(THEMES)

export const TITLE_TEMPLATES: TextTemplate[] = Object.entries(THEMES).flatMap(([group, list], c) =>
  list.split('|').map((content, i): TextTemplate => {
    const n = c * 24 + i
    return {
      id: `tpl-${group.toLowerCase()}-${i + 1}`,
      name: content,
      content,
      group: group as TextTemplate['group'],
      font: EXTRA_FONTS[n % 148] as TextTemplate['font'],
      color: COLORS[(n + c) % COLORS.length],
      style: STYLES[(n + Math.floor(n / 7)) % STYLES.length],
      size: i % 3 === 0 ? 3 : 2,
      pos: POSITIONS[i % 3],
    }
  }),
)

const loading = new Map<string, Promise<void>>()

/** Weight to request for fonts added from the online catalog. */
export const CATALOG_WEIGHTS = new Map<string, number>()

/** Weight of a Google font, or undefined for the app's original fonts. */
export const titleFontWeight = (font: string) => CATALOG_WEIGHTS.get(font) ?? (EXTRA_FONTS.includes(font) ? 400 : undefined)

/** Loads a title font from Google Fonts. Safe to call on every frame. Never rejects. */
export function loadTitleFont(font: string): Promise<void> {
  const weight = titleFontWeight(font)
  if (weight === undefined) return Promise.resolve()
  let p = loading.get(font)
  if (!p) {
    p = new Promise<void>((resolve) => {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = `https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}${weight === 400 ? '' : `:wght@${weight}`}&display=swap`
      link.onload = () => void document.fonts.load(`${weight} 24px "${font}"`).then(() => resolve(), () => resolve())
      link.onerror = () => {
        link.remove()
        loading.delete(font)
        resolve()
      }
      document.head.appendChild(link)
    })
    loading.set(font, p)
  }
  return p
}
