/* Craft Cut Carat — interactive sourcing globe. Needs ccc-globe-data.js loaded first. */
(function(){
var GEMS={
  'Tourmaline':{icon:'💎',color:'Multi-color',history:'Tourmaline comes from the Sinhalese word "turmali" meaning mixed gems. Brazilian tourmalines were first sent to Europe in the 1500s, mistaken for other stones. Today Brazil produces the finest Paraíba tourmalines — electric neon blue-green — worth more per carat than diamonds.',spiritual:'A powerful protector and grounding stone. Clears negative energy, balances the chakras, and strengthens the aura. Each color carries unique energy: black protects, pink opens the heart, green brings abundance.',astro:'Birthstone for October. Associated with Libra and Scorpio. Aligns with Venus for love and Mercury for communication.'},
  'Topaz':{icon:'🔷',color:'Blue, Imperial Gold, Clear',history:'Imperial Topaz from Ouro Preto, Brazil has been prized since the 18th century. Russian Czars once monopolized the finest orange-pink "Imperial" specimens.',spiritual:'Brings joy, abundance and good health. Blue topaz enhances communication. Golden topaz attracts wealth and success, activating the solar plexus chakra.',astro:'Birthstone for November. Associated with Sagittarius. Governed by Jupiter — planet of expansion and fortune.'},
  'Amethyst':{icon:'💜',color:'Purple to Deep Violet',history:'Ancient Greeks believed amethyst prevented intoxication — wine cups were carved from it. Vast Brazilian deposits in the 19th century made it widely available but no less beloved.',spiritual:'The stone of spiritual protection. Calms the mind, enhances meditation, opens the third eye. Transmutes negative energy and aids overcoming addiction.',astro:'Birthstone for February. Associated with Pisces and Aquarius. Ruled by Jupiter and Neptune — wisdom and intuition.'},
  'Aquamarine':{icon:'🩵',color:'Sky Blue to Sea Blue',history:'Named from Latin "aqua marina." Ancient sailors carried it for safe passage. Brazil\'s Marambaia mine produces extraordinary large crystals.',spiritual:'The stone of courage, clarity and calm. Soothes anxiety, promotes clear communication, carries the healing energy of the ocean.',astro:'Birthstone for March. The zodiac stone of Pisces. Governed by the Moon and Neptune.'},
  'Emerald':{icon:'💚',color:'Rich Green',history:'Colombia has produced emeralds for over 500 years, supplying the Aztec and Inca empires. The Muzo and Chivor mines produce the world\'s finest specimens with unique "jardin" inclusions.',spiritual:'The stone of the heart and abundance. Opens the heart chakra, bringing harmony and healing into relationships.',astro:'Birthstone for May. The zodiac stone of Taurus and Cancer. Ruled by Venus — planet of love and prosperity.'},
  'Ametrine':{icon:'🔮',color:'Purple & Gold bicolor',history:'Found commercially in only ONE place on earth — the Anahi mine in eastern Bolivia. Legend says a Spanish conquistador received the mine as a dowry when he married a Yuqui princess named Anahi.',spiritual:'Combines spiritual amethyst with golden citrine energy. Harmonizes the spiritual and material, clears stress, amplifies creativity.',astro:'Associated with Pisces (amethyst) and Gemini (citrine). Connected to Jupiter and Mercury — perfect for visionaries.'},
  'Bolivianite':{icon:'✨',color:'Purple-Orange bicolor',history:'Trade name for Ametrine, honoring its sole Bolivian origin at the Anahi mine — the only commercial source in the world.',spiritual:'Bridges intention and action. Clears blockages in solar plexus and crown chakras simultaneously. Excellent for meditation and manifestation.',astro:'Dual-natured stone associated with Libra and Gemini. Governed by Mercury and Jupiter.'},
  'Sapphire':{icon:'🔵',color:'Blue, Pink, Yellow, Parti',history:'Sri Lanka (Ceylon) has produced sapphires for over 2,000 years. The Star of India (563 ct) and Princess Diana\'s famous 12-carat engagement ring sapphire are both Ceylon origin.',spiritual:'The stone of wisdom and divine favor. Activates the third eye and throat chakras, enhancing intuition and truthful expression.',astro:'Birthstone for September. The zodiac stone of Virgo and Libra. Associated with Saturn in Vedic astrology.'},
  'Ruby':{icon:'❤️',color:'Deep Red to Pinkish-Red',history:'Myanmar\'s Mogok Valley — "The Valley of Rubies" — has yielded the finest "pigeon blood" rubies for 800 years. Warriors embedded rubies into their flesh believing it made them invincible.',spiritual:'The stone of passion, protection and vitality. Activates the base chakra, igniting life-force energy. Shields against psychic attack.',astro:'Birthstone for July. Zodiac stone of Cancer and Leo. Ruled by the Sun — representing the soul and creative power.'},
  'Spinel':{icon:'🔴',color:'Red, Pink, Blue, Black',history:'The 170-carat "Black Prince\'s Ruby" in the British Crown Jewels is actually a red spinel. Myanmar and Sri Lanka produce the world\'s finest, with demand soaring as collectors recognize its superior brilliance.',spiritual:'A stone of revitalization — replenishes energy, encourages new hope, relieves burdens of worry.',astro:'Associated with Scorpio and Aries. Connected to Mars and Pluto — representing power and transformation.'},
  'Peridot':{icon:'🟢',color:'Lime to Olive Green',history:'One of the oldest gems known, mined for 3,500+ years. The Egyptians called it the "gem of the sun." Some peridots are found in pallasite meteorites billions of years old.',spiritual:'The stone of light and cleansing. Releases old patterns and negative attachments. Opens the heart to joy and abundance.',astro:'Birthstone for August. Zodiac stone of Leo and Virgo. Governed by Mercury — healing and intelligence.'},
  'Tanzanite':{icon:'💙',color:'Blue-Violet, Trichroic',history:'Discovered in 1967 near Mount Kilimanjaro and introduced by Tiffany & Co. Exists in only ONE location on Earth — a 7km strip near Merelani. May be exhausted within a generation.',spiritual:'The stone of transformation and spiritual awakening. Facilitates communication with higher realms, activates the third eye and crown chakras.',astro:'Birthstone for December. Associated with Sagittarius and Libra. Governed by Saturn and Jupiter.'},
  'Tsavorite':{icon:'💚',color:'Vivid Green',history:'Discovered in 1967 by British geologist Campbell Bridges along the Tanzania-Kenya border. Offers emerald-like color with superior brilliance and fewer inclusions.',spiritual:'A stone of vitality and prosperity. Amplifies the heart chakra, attracting abundance and strengthening the immune system.',astro:'Associated with Taurus and Cancer. Governed by Venus — ruling beauty and abundance.'},
  'Padparadscha':{icon:'🌸',color:'Orange-Pink Sunset Sapphire',history:'The name comes from the Sinhalese "padma raga," meaning lotus blossom. This is the rarest of the fancy sapphires, prized for a delicate balance of pink and orange that echoes a tropical sunset. The alluvial gravels of Ratnapura, Sri Lanka have been its classic source for centuries, and Ceylon stones still command a premium for their soft golden glow.',spiritual:'Known in lore as the lotus stone: a stone of joy, creative passion and calm. Said to unite the heart and sacral chakras, inspire balance and sincerity, and bring peace and emotional harmony.',astro:'As a sapphire variety it shares the September birthstone. In tradition it is linked to the sacral and heart chakras and to gentle, creative, sunset energy.'},
  'Opal':{icon:'🌈',color:'Rainbow Play of Color',history:'Aboriginal Australians have treasured opal for over 10,000 years. Lightning Ridge produces rare black opal — the world\'s most valuable. Australia supplies 95% of the world\'s opals.',spiritual:'The stone of inspiration and amplification. Enhances imagination, brings emotional freedom, magnifies intentions.',astro:'Birthstone for October. Associated with Libra and Cancer. Governed by the Moon — emotion and intuition.'},
  'Roman Glass':{icon:'🏺',color:'Iridescent Blue-Green Patina',history:'Made across the Roman Empire from the 1st century BCE to the 4th century CE, after the invention of glassblowing revolutionized glassmaking. Buried for nearly two thousand years in mineral-rich soils, the glass weathered into layers of silica gel that split light into a rainbow sheen. Each shard is a one-of-a-kind relic of antiquity.',spiritual:'Known as the stone of time and memory. Said to carry ancestral wisdom, support transformation and emotional healing, and bring serenity and patience.',astro:'Not a traditional birthstone. In metaphysical lore it is linked to the throat and heart chakras and to themes of renewal, ancestry and protective grace.'},
  'Jet':{icon:'🖤',color:'Velvet Black',history:'Jet is fossilized wood (lignite), not a true mineral. Its name comes from the ancient Greek "gagates," after Gages in Lycia. Whitby, Yorkshire has been famous for it since prehistoric times, and it became the mourning gem of Victorian Europe after Queen Victoria wore Whitby jet for Prince Albert. Deposits also exist in Spain and Germany.',spiritual:'The stone of remembrance, protection and grounding. Said to absorb negative energy, dispel sadness, honor ancestral memory and activate the root chakra.',astro:'Not a traditional birthstone. In lore it is tied to Saturn, to protection and mourning, and to grounding and inner peace.'},
  'Pearl':{icon:'🤍',color:'Lustrous White, Cream, Pink, Black',history:'The only gem made by a living creature, formed in layers of nacre inside oysters and mussels. Japan\'s Mie Prefecture is the birthplace of cultured pearls, where Kokichi Mikimoto perfected the method in the early 1900s. Natural pearls were once so rare that they were worth more than diamonds.',spiritual:'A stone of purity, calm and wisdom gained through experience. Said to soothe emotions, support sincerity and loyalty, and bring balance and serenity.',astro:'Birthstone for June, shared with moonstone and alexandrite. Associated with Cancer and ruled by the Moon.'},
  'Tiger\'s Eye':{icon:'🐯',color:'Golden-Brown Chatoyant Quartz',history:'Named for its golden-brown color and the silky "shimmer" that resembles a cat\'s eye. It forms when quartz replaces fibrous crocidolite. Major deposits were found in the Griquatown area of South Africa in the 1800s, and Western Australia\'s Hamersley Range is another famous source. Roman soldiers wore it into battle as a stone of courage.',spiritual:'The stone of courage, insight and personal power. Said to dispel fear, boost confidence and willpower, protect the wearer and bring good fortune and abundance. Associated with the solar plexus chakra.',astro:'Associated with Capricorn and Leo. Linked to the Sun and Mars in tradition, for strength, vitality and confidence.'},
  'Andalusite':{icon:'🧿',color:'Olive Green to Red-Brown Pleochroic',history:'Named in the 1790s after Andalusia, Spain, though the first specimens actually came from the Guadalajara region. Its cross-marked chiastolite variety was carried for centuries by pilgrims on the Camino de Santiago. Fine transparent gems are found in Brazil and Sri Lanka. Strong pleochroism shows green, red and golden-brown in one stone depending on the viewing angle.',spiritual:'The seeing stone of balance and harmony. Said to align opposing forces, build adaptability and inner strength, dispel fear and support self-realization. The chiastolite cross is a classic protective amulet.',astro:'Linked to the root and third eye chakras. In tradition it is a stone of transformation and balance, associated with Virgo and Libra.'},
  'Paraiba':{icon:'💎',color:'Neon Electric Blue to Green',history:'Discovered in 1989 in the state of Paraiba, Brazil by prospector Heitor Dimas Barbosa after years of digging. This copper-bearing tourmaline stunned the 1990 Tucson Gem Show with its electric neon glow, and later finds in Nigeria and Mozambique extended its rare legacy. Among the rarest gems on Earth, it rivals fine emeralds and sapphires in prestige.',spiritual:'The stone of electric light: said to inspire creativity and clear communication, renew emotions, awaken the throat and third eye chakras, and encourage joyful self-expression.',astro:'As a tourmaline it relates to October. In tradition it carries a high-vibration, fluid energy linked to clarity, insight and inner truth.'},
  'Morganite':{icon:'🌸',color:'Peach to Rose-Pink Beryl',history:'First identified in Madagascar in 1910 and named in 1911 by gemologist George Frederick Kunz after financier and mineral collector J.P. Morgan. Historic deposits in Pala (California), Madagascar and Minas Gerais (Brazil) yield magnificent rose and peach crystals. A pink member of the beryl family, popular today in romantic and bridal jewelry.',spiritual:'The stone of divine love. Said to open the heart chakra to unconditional love, emotional healing and compassion, soothing grief and stress and bringing inner peace and patience.',astro:'A pink beryl, the family that includes the March birthstone aquamarine. Linked to the heart chakra and to Venus-style themes of love, harmony and gentle strength.'},
  'Serpentine':{icon:'🐍',color:'Mottled Green',history:'Named from the Latin "serpentinus" for its scaly, mottled green look like a snake. The Lizard Peninsula in Cornwall, England is famous for decorative serpentine, and the Urals, Greece, Cyprus and New Zealand (Maori pounamu-style carvings) are other classic sources. Ancient Greeks and Romans carved it into amulets, vessels and columns as protection against venom and illness.',spiritual:'The serpent stone of wisdom, healing and rebirth. Said to shed old patterns, ground the spirit, open the heart and kundalini energy, and bring emotional peace and protection from ills.',astro:'Associated with the heart and kundalini chakras and with Earth energy. In tradition it relates to Gemini and Scorpio themes of transformation and renewal.'},
  'Heliodor':{icon:'☀️',color:'Golden Yellow Beryl',history:'Named from the Greek "helios" (sun) and "doron" (gift): the gift of the sun. Its famous golden variety was discovered in Namibia in 1910, but golden beryls have been mined for millennia in the Ural Mountains of Russia, Minas Gerais in Brazil and the gem gravels of Sri Lanka. Ancient civilizations prized them as sacred stones of solar power and royalty.',spiritual:'The stone of true will. Said to boost personal power, confidence and clear thinking, bring joy and abundance, and activate the solar plexus chakra with warmth and vitality.',astro:'A golden beryl, from the same family as aquamarine (March) and emerald (May). In tradition it is ruled by the Sun and linked to Leo and the solar plexus chakra.'},
  'Moonstone':{icon:'🌙',color:'Blue-White Adularescent Sheen',history:'Named for its moon-like sheen and billowy glow, called adularescence, caused by thin alternating feldspar layers scattering light. Sri Lanka and southern India have mined it since ancient times. Roman and Greek legends held that moonstone was solidified moonlight, and Art Nouveau jewelers such as Rene Lalique and Louis Comfort Tiffany prized it.',spiritual:'The stone of intuition and new beginnings. Said to bring calm, enhance dreams and inner vision, balance emotions and open the third eye and crown chakras with lunar peace. Long a traveler\'s amulet for protection at night.',astro:'Birthstone for June. Ruled by the Moon and linked to Cancer, Libra and Scorpio. Said to be strongest during the waxing moon.'},
  'Sunstone':{icon:'🧡',color:'Copper-Orange Sparkling Feldspar',history:'Named for its warm glittering sheen, called aventurescence, caused by tiny copper or hematite platelets inside the feldspar. Sunstone has been found for ages in Norway and Siberia, but today Oregon is famed for producing some of the most brilliant coppery-orange stones, found in ancient volcanic lava flows. Oregon named it the state gemstone.',spiritual:'The stone of vitality and joy. Said to bring warmth, confidence and success, dispel depression, boost creativity and passion, and energize the solar plexus and sacral chakras.',astro:'Linked to Leo and ruled by the Sun. In tradition it is a stone of vitality, luck and personal power.'},
  'Chrysoberyl':{icon:'🐱',color:'Yellow-Green, Cat\'s-Eye & Alexandrite',history:'Named from the Greek "khrusos" (gold) and "beryllos." It is chemically distinct from beryl and is the parent of cat\'s-eye and alexandrite. For over a millennium Ceylon (Sri Lanka) supplied fine chatoyant stones to Asian royal courts. Brazil (Minas Gerais) yielded abundant yellow-green gems in the 1700s, and Russia\'s Ural Mountains made alexandrite legendary. A cat\'s-eye ring given in 1878 by Prince Arthur sparked a global craze.',spiritual:'The stone of endurance and protection. Cat\'s-eye is an ancient talisman against the evil eye. Said to bring self-discipline, inner strength, prosperity and luck, balancing the solar plexus and third eye chakras.',astro:'A hardness of 8.5 makes it one of the toughest gems. Related to June through alexandrite, and in Vedic tradition cat\'s-eye is linked to Ketu.'},
  'Alexandrite':{icon:'🔮',color:'Green by Day, Red by Candlelight',history:'Discovered in Russia\'s Ural Mountains in 1830, on the birthday of the future Tsar Alexander II, and named in his honor. Because it showed the imperial military colors of red and green, it became a Russian national symbol. When the Ural mines were exhausted, major deposits were found in Brazil and Sri Lanka, the main sources today. A chromium-bearing chrysoberyl, it is famous for its dramatic color change.',spiritual:'The stone of balance and transformation. Said to harmonize the physical and spiritual realms, inspire creativity, courage and hope, and bring good fortune and prosperity. Linked to the heart and third eye chakras.',astro:'Birthstone for June, with pearl and moonstone. Associated with Gemini and tradition links its color change to the balance of day and night.'},
  'Citrine':{icon:'🟡',color:'Golden Yellow to Orange-Brown Quartz',history:'Named from the French "citron" (lemon) for its yellow color. Natural citrine is a rare yellow-to-orange quartz, colored by traces of iron; most of the market is heated amethyst. Brazil, especially Rio Grande do Sul, is the world\'s leading source. Ancient Greeks carved it into gems and talismans, and in 18th-century Scotland it adorned royal jewelry and sword hilts.',spiritual:'The merchant\'s stone of abundance and joy. Said to attract prosperity and success, boost confidence and creativity, dispel negativity and warm the solar plexus chakra.',astro:'Birthstone for November, with topaz. Associated with Gemini, Aries and Leo and linked to the Sun in tradition.'},
  'Lab Sapphire':{icon:'💙',color:'Blue, Yellow, Pink, Colorless, Lab-Grown Corundum',history:'Lab-grown sapphire is corundum, aluminium oxide, with the same chemistry, structure and properties as the natural stone. The story begins in 1877 when the French chemist Edmond Frémy melted alumina to grow tiny ruby crystals. In 1902 Auguste Verneuil announced flame fusion, dropping fine powder through a very hot flame to build a crystal, the first commercially successful way to make gems. Today lab sapphire is used in watch crystals, camera lens covers and tough optical windows as well as jewellery. A gemmologist with a microscope can usually tell it from natural stone, so every stone I sell is labelled Lab-Grown.',spiritual:'Traditionally said of the natural sapphire: wisdom, calm and clear thinking. Lab-grown sapphire is the same mineral, so many people wear it for the same meaning.',astro:'The natural sapphire is the September birthstone, and lab-grown sapphire is the same mineral.'},
  'Lab Ruby':{icon:'❤️',color:'Red, Pink, Lab-Grown Corundum',history:'Lab-grown ruby is corundum coloured by chromium, with the same chemistry, structure and properties as natural ruby. Ruby was the first gem to be made commercially. Edmond Frémy grew small crystals in 1877, ruby sold in Geneva in the 1880s was later found to be made of fused ruby fragments, and in 1902 Auguste Verneuil made large clear crystals by flame fusion. In 1960 a synthetic ruby crystal powered the first working laser. A trained eye usually needs a microscope to separate lab ruby from natural, so I always label it Lab-Grown.',spiritual:'Traditionally said of the natural ruby: passion, courage and vitality. Lab-grown ruby is the same mineral, so it carries the same meaning for many wearers.',astro:'The natural ruby is the July birthstone, and lab-grown ruby is the same mineral.'},
  'Lab Padparadscha':{icon:'🌸',color:'Pink-Orange, Lotus Blossom, Lab-Grown Corundum',history:'Padparadscha is a rare pink-orange sapphire, and the natural stones come mostly from Sri Lanka. Lab-grown padparadscha-coloured sapphire is corundum grown by the same flame fusion method Auguste Verneuil announced in 1902, with trace elements added to reach the pink-orange colour. The chemistry, structure and properties match natural corundum. What counts as true padparadscha is argued over by labs, so I describe my stones as lab-grown padparadscha-coloured sapphire.',spiritual:'The natural stone is linked to the lotus blossom and to creativity, balance and warmth. Lab-grown stones share the colour and the meaning people give it.',astro:'Not a traditional birthstone. It is treated as a variety of sapphire.'},
  'Lab Spinel':{icon:'💠',color:'Blue, Red, Pink, Violet, Lab-Grown Spinel',history:'Spinel is magnesium aluminium oxide. Lab-grown spinel was first made by flame fusion in the early 1900s, soon after Verneuil\'s ruby work. Flame-fusion spinel contains extra alumina, which makes it a little different from natural spinel and easy for a lab to identify. For decades it was sold as a stand-in for aquamarine and blue sapphire. Spinel grown by other methods can match natural spinel more closely. Either way it is labelled Lab-Grown.',spiritual:'The natural spinel is said to bring renewal and energy, and it was long mistaken for ruby in royal collections. Lab-grown spinel is valued for the same bright colours.',astro:'The natural spinel is a modern August birthstone.'},
  'Lab Emerald':{icon:'💚',color:'Green, Lab-Grown Beryl',history:'Lab-grown emerald is beryl coloured by chromium or vanadium, with the same chemistry and structure as natural emerald. Carroll Chatham grew the first commercial lab emeralds in the 1930s using a flux method. Hydrothermal growth, which uses hot pressurised water, followed later in the twentieth century. Natural emeralds carry visible inclusions and are usually treated with oil. Lab emeralds are often cleaner, and a lab can tell the two apart by their growth patterns. Every stone I sell is labelled Lab-Grown.',spiritual:'Traditionally said of the natural emerald: love, renewal and loyalty. Lab-grown emerald is the same mineral and shares the colour and the meaning.',astro:'The natural emerald is the May birthstone, and lab-grown emerald is the same mineral.'},
  'Cubic Zirconia':{icon:'🔹',color:'Colorless, Lab-Grown Zirconium Dioxide',history:'Cubic zirconia is zirconium dioxide, stabilised with yttrium or calcium. It has no natural twin that is used as a gem, so it is a lab-grown material, not a copy of a mined stone. It is grown by skull melting, where powder is heated by radio waves inside a water-cooled copper shell and the middle melts while the outer crust stays solid. The method was developed in the Soviet Union in the 1970s, and cubic zirconia replaced earlier diamond simulants. It is a diamond look-alike, not a diamond.',spiritual:'A modern gem with no old lore. People choose it for clarity, brilliance and affordability.',astro:'Not a traditional birthstone.'},
  'Nano Crystal':{icon:'🌊',color:'Paraiba-Blue, Neon Green, Lab-Grown Glass-Ceramic',history:'Nano crystal is a lab-made glass-ceramic. Glass ceramics were discovered at Corning in the 1950s by Donald Stookey, who found that nucleating agents such as titanium dioxide make billions of tiny crystals form evenly inside glass. Gem makers use the same idea to produce vivid colours, including a neon blue that imitates Paraiba tourmaline. It has no natural twin. It is not tourmaline, so I describe it as lab-made nano crystal.',spiritual:'A modern material with no traditional lore. People choose it for its glowing colour.',astro:'Not a traditional birthstone.'},
  'Moissanite':{icon:'✨',color:'Colorless, Near-Colorless, Fiery Brilliance',history:'First discovered in 1893 by Nobel-winning French chemist Henri Moissan in meteorite fragments at Diablo Canyon, Arizona. He first mistook the crystals for diamond and identified them as silicon carbide in 1904. Natural moissanite is so rare that virtually all gem-quality stones today are grown in laboratories. It is harder than sapphire and has even more fire than diamond.',spiritual:'The stone of cosmic harmony, born of starlight. Said to bring resilience, mental focus, ambition and confidence, and to connect the third eye and crown chakras to universal wisdom.',astro:'Not a traditional birthstone. In lore it is a starborn gem linked to cosmic energy, transformation and spiritual alignment.'},
  'Garnet':{icon:'🍷',color:'Deep Red, Orange, Green, Purple',history:'Named from the Latin "granatum" (pomegranate) for its seed-like red crystals. Garnet is a family of related minerals, from red pyrope and almandine to orange spessartine, green tsavorite and demantoid, and purple rhodolite. It has been worn since the Bronze Age, and Roman signet rings and Victorian jewelry made it a classic. Sources include Tanzania, Madagascar, Sri Lanka, India and Idaho.',spiritual:'The stone of passion, energy and commitment. Said to revitalize the body and spirit, bring courage, protect travelers, and ground the root chakra with lasting devotion.',astro:'Birthstone for January. Associated with Capricorn and Aquarius and linked to Mars in tradition, for vitality and perseverance.'},
  'Diamond':{icon:'💎',color:'Colorless to Fancy Colors',history:'Carbon crystallized deep in the Earth under extreme heat and pressure, then carried to the surface by ancient volcanic eruptions. India was the first source, but the 1860s discoveries near Kimberley, South Africa began the modern diamond age. Russia (Siberia), Botswana, Canada and Australia\'s Argyle mine (famed for pink diamonds) became major sources. The name comes from the Greek "adamas," meaning unconquerable.',spiritual:'The stone of clarity, strength and lasting love. Said to amplify energy and intention, bring purity of mind, and connect the crown chakra to higher purpose.',astro:'Birthstone for April. Associated with Aries and Taurus and ruled by Venus in tradition. The hardest natural material at 10 on the Mohs scale.'}
};

// country = exact name in the Natural Earth dataset (used to highlight the country shape)
var SOURCES=[
  {name:'Brazil',country:'Brazil',flag:'🇧🇷',lat:-10,lng:-55,gems:['Tourmaline','Paraiba','Morganite','Heliodor','Chrysoberyl','Alexandrite','Citrine','Topaz','Amethyst','Aquamarine'],dealer:'Mine direct & Pala International'},
  {name:'Colombia',country:'Colombia',flag:'🇨🇴',lat:4,lng:-74,gems:['Emerald'],dealer:'Colombian Emerald direct dealers'},
  {name:'Bolivia',country:'Bolivia',flag:'🇧🇴',lat:-17,lng:-65,gems:['Ametrine','Bolivianite'],dealer:'Mine direct — Anahi Mine'},
  {name:'Madagascar',country:'Madagascar',flag:'🇲🇬',lat:-19,lng:46.7,gems:['Sapphire','Tourmaline','Spinel','Garnet','Morganite'],dealer:'Nomad Gems & direct'},
  {name:'Sri Lanka',country:'Sri Lanka',flag:'🇱🇰',lat:7.8,lng:80.7,gems:['Sapphire','Padparadscha','Ruby','Spinel','Garnet','Moonstone','Chrysoberyl','Alexandrite'],dealer:'Ceylon direct & ICA dealers'},
  {name:'Myanmar',country:'Myanmar',flag:'🇲🇲',lat:21,lng:96,gems:['Ruby','Spinel','Peridot'],dealer:'World renowned gem dealers'},
  {name:'Tanzania',country:'Tanzania',flag:'🇹🇿',lat:-6.3,lng:34.9,gems:['Tanzanite','Tsavorite','Garnet','Spinel'],dealer:'Tanzanite One & direct'},
  {name:'Australia',country:'Australia',flag:'🇦🇺',lat:-25,lng:134,gems:['Sapphire','Opal','Diamond'],dealer:'Australian gem dealers'},
  {name:'Italy',country:'Italy',flag:'🇮🇹',lat:42.8,lng:12.5,gems:['Roman Glass'],dealer:'Antiquities & ancient-glass dealers'},
  {name:'United Kingdom',country:'United Kingdom',flag:'🇬🇧',lat:54.5,lng:-0.6,gems:['Jet','Serpentine'],dealer:'Whitby, Yorkshire jet specialists'},
  {name:'Japan',country:'Japan',flag:'🇯🇵',lat:34.3,lng:136.8,gems:['Pearl'],dealer:'Mikimoto region & Akoya pearl farms'},
  {name:'South Africa',country:'South Africa',flag:'🇿🇦',lat:-28.8,lng:23.3,gems:['Tiger\'s Eye','Diamond'],dealer:'Griqualand West & Northern Cape dealers'},
  {name:'Spain',country:'Spain',flag:'🇪🇸',lat:40.0,lng:-3.7,gems:['Andalusite'],dealer:'Andalusia & Guadalajara region sources'},
  {name:'Namibia',country:'Namibia',flag:'🇳🇦',lat:-22.0,lng:16.0,gems:['Heliodor'],dealer:'Erongo Region direct sources'},
  {name:'Oregon, USA',country:'United States of America',flag:'🇺🇸',lat:42.5,lng:-119.9,gems:['Sunstone'],dealer:'Oregon sunstone mine direct'},
  {name:'Russia',country:'Russia',flag:'🇷🇺',lat:57.0,lng:60.5,gems:['Alexandrite','Diamond'],dealer:'Ural Mountains historic sources'},
  {name:'Arizona, USA',country:'United States of America',flag:'🇺🇸',lat:35.0,lng:-111.0,gems:['Moissanite'],dealer:'Lab-grown (natural is meteorite-rare)'},
  {name:'China',country:'China',flag:'🇨🇳',lat:35.0,lng:105.0,gems:['Lab Sapphire','Lab Ruby','Lab Padparadscha','Lab Spinel','Lab Emerald','Cubic Zirconia','Nano Crystal','Moissanite'],dealer:'Lab-grown stones sourced through Chinese factories & suppliers'},
  {name:'Ontario, Canada',country:'Canada',flag:'🇨🇦',lat:44,lng:-79.4,gems:['Tourmaline','Amethyst'],dealer:'Direct — this is where we cut!'}
];


(function(){
  var TOPO = window.CCC_TOPO, LAKES = window.CCC_LAKES;
  var land      = topojson.merge(TOPO, TOPO.objects.countries.geometries);
  var borders   = topojson.mesh(TOPO, TOPO.objects.countries, function(a,b){return a!==b;});
  var features  = topojson.feature(TOPO, TOPO.objects.countries).features;
  var byName = {};
  features.forEach(function(f){ byName[f.properties.name] = f; });
  var graticule = d3.geoGraticule10();

  var canvas = document.getElementById('cccGlobeCanvas');
  var ctx = canvas.getContext('2d');
  var base = document.createElement('canvas');
  var bctx = base.getContext('2d');
  var wrap = document.getElementById('cccGlobeWrap');
  var tip  = document.getElementById('cccTip');

  var proj = d3.geoOrthographic().clipAngle(90).precision(1);
  var path = d3.geoPath(proj);

  var SIZE = 420, R = 200, cx = 210, cy = 210, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var rot = [-20, -18, 0];         // d3 rotation: centre of view = [-rot0, -rot1]
  var zoom = 1;
  var selectedIdx = -1;
  var mode = 'auto';               // auto | drag | fling | fly | idle
  var vel = {x:0, y:0};
  var baseKey = '';

  function resize(){
    SIZE = wrap.clientWidth || 420;
    canvas.width = base.width = Math.round(SIZE * dpr);
    canvas.height = base.height = Math.round(SIZE * dpr);
    canvas.style.width = SIZE + 'px'; canvas.style.height = SIZE + 'px';
    cx = cy = SIZE / 2; R = SIZE / 2 - 7;
    baseKey = '';
  }

  function applyProj(){
    proj.translate([cx, cy]).scale(R * zoom).rotate(rot);
  }

  // ---------- draw the heavy static layers into the offscreen canvas ----------
  function renderBase(){
    applyProj();
    var Rr = R * zoom;
    var c = bctx;
    c.setTransform(dpr,0,0,dpr,0,0);
    c.clearRect(0,0,SIZE,SIZE);
    path.context(c);

    // atmosphere glow just outside the sphere
    var atm = c.createRadialGradient(cx,cy,Rr*0.97,cx,cy,Rr+7);
    atm.addColorStop(0,'rgba(140,120,255,.45)'); atm.addColorStop(1,'rgba(140,120,255,0)');
    c.beginPath(); c.arc(cx,cy,Rr+7,0,Math.PI*2); c.fillStyle=atm; c.fill();

    c.save();
    c.beginPath(); c.arc(cx,cy,Rr,0,Math.PI*2); c.clip();

    // ocean
    var oc = c.createRadialGradient(cx-Rr*.35,cy-Rr*.35,Rr*.05,cx,cy,Rr*1.05);
    oc.addColorStop(0,'#2b3f9c'); oc.addColorStop(.55,'#162a78'); oc.addColorStop(1,'#080f3a');
    c.fillStyle = oc; c.fillRect(0,0,SIZE,SIZE);

    // graticule
    c.beginPath(); path(graticule);
    c.strokeStyle='rgba(160,150,255,.13)'; c.lineWidth=.5; c.stroke();

    // land (one path: fill + coastline)
    var lg = c.createLinearGradient(cx-Rr,cy-Rr,cx+Rr,cy+Rr);
    lg.addColorStop(0,'#5fae8c'); lg.addColorStop(1,'#2f7a68');
    c.beginPath(); path(land);
    c.fillStyle = lg; c.fill();
    c.strokeStyle='rgba(205,245,225,.7)'; c.lineWidth=.8; c.stroke();

    // selected country highlight
    if (selectedIdx >= 0) {
      var f = byName[SOURCES[selectedIdx].country];
      if (f) {
        c.beginPath(); path(f);
        c.fillStyle='rgba(240,192,96,.62)'; c.fill();
        c.strokeStyle='#f0c060'; c.lineWidth=1.1; c.stroke();
      }
    }

    // country borders
    c.beginPath(); path(borders);
    c.strokeStyle='rgba(20,14,60,.55)'; c.lineWidth=.55; c.stroke();

    // lakes (Great Lakes etc.) drawn over land + borders
    c.beginPath(); path(LAKES);
    c.fillStyle='#1a2c80'; c.fill();
    c.strokeStyle='rgba(205,245,225,.5)'; c.lineWidth=.5; c.stroke();

    // 3-D shading: light from top-left, dark limb
    var sh = c.createRadialGradient(cx-Rr*.42,cy-Rr*.42,Rr*.1,cx,cy,Rr*1.02);
    sh.addColorStop(0,'rgba(255,255,255,.10)'); sh.addColorStop(.55,'rgba(5,3,30,0)'); sh.addColorStop(1,'rgba(5,3,30,.62)');
    c.fillStyle = sh; c.fillRect(0,0,SIZE,SIZE);
    c.restore();

    // rim
    c.beginPath(); c.arc(cx,cy,Rr,0,Math.PI*2);
    c.strokeStyle='rgba(150,130,255,.45)'; c.lineWidth=1.3; c.stroke();
  }

  function visible(s){
    return d3.geoDistance([s.lng, s.lat], [-rot[0], -rot[1]]) < Math.PI/2 - 0.03;
  }

  function pinXY(s){ return proj([s.lng, s.lat]); }

  function roundRect(c,x,y,w,h,r){
    c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath();
  }

  function draw(){
    var key = rot[0].toFixed(3)+'|'+rot[1].toFixed(3)+'|'+zoom.toFixed(3)+'|'+selectedIdx+'|'+SIZE;
    if (key !== baseKey) { renderBase(); baseKey = key; }
    applyProj();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(base,0,0);
    ctx.setTransform(dpr,0,0,dpr,0,0);

    // pins
    var now = performance.now();
    SOURCES.forEach(function(s,i){
      if (i === selectedIdx || !visible(s)) return;
      var p = pinXY(s);
      ctx.beginPath(); ctx.arc(p[0],p[1],7,0,Math.PI*2); ctx.fillStyle='rgba(176,144,255,.25)'; ctx.fill();
      ctx.beginPath(); ctx.arc(p[0],p[1],4,0,Math.PI*2);
      ctx.fillStyle='#d9ccff'; ctx.shadowColor='#b090ff'; ctx.shadowBlur=10; ctx.fill(); ctx.shadowBlur=0;
      ctx.strokeStyle='rgba(60,30,140,.9)'; ctx.lineWidth=1; ctx.stroke();
    });
    if (selectedIdx >= 0 && visible(SOURCES[selectedIdx])) {
      var s = SOURCES[selectedIdx], p = pinXY(s), x = p[0], y = p[1];
      var ph = (now % 1700) / 1700;
      ctx.beginPath(); ctx.arc(x,y,7+20*ph,0,Math.PI*2);
      ctx.strokeStyle='rgba(240,192,96,'+(0.8*(1-ph)).toFixed(3)+')'; ctx.lineWidth=2; ctx.stroke();
      // label pill above the pin (the pin itself stays exactly on the location)
      var label = s.flag + ' ' + s.name;
      ctx.font = '700 12px -apple-system,BlinkMacSystemFont,sans-serif';
      var w = ctx.measureText(label).width + 20, h = 24, lx = x - w/2, ly = y - 42;
      ctx.beginPath(); ctx.moveTo(x,y-8); ctx.lineTo(x,ly+h);
      ctx.strokeStyle='rgba(240,192,96,.9)'; ctx.lineWidth=1.5; ctx.stroke();
      roundRect(ctx,lx,ly,w,h,12); ctx.fillStyle='rgba(22,14,58,.95)'; ctx.fill();
      ctx.strokeStyle='#f0c060'; ctx.lineWidth=1.3; ctx.stroke();
      ctx.fillStyle='#ffe3a3'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(label,x,ly+h/2+.5);
      // the pin
      ctx.beginPath(); ctx.arc(x,y,6.5,0,Math.PI*2);
      ctx.fillStyle='#f0c060'; ctx.shadowColor='#f0c060'; ctx.shadowBlur=18; ctx.fill(); ctx.shadowBlur=0;
      ctx.strokeStyle='#fff'; ctx.lineWidth=1.8; ctx.stroke();
    }
  }

  // ---------- animation loop ----------
  var fly = null;
  function ease(t){ return t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2; }
  function wrapLon(l){ return ((l+180)%360+360)%360-180; }
  function clampLat(v){ return Math.max(-90, Math.min(90, v)); }

  var onScreen = true, looping = false;
  function loop(){
    if (!onScreen) { looping = false; return; }
    var now = performance.now();
    if (mode === 'auto') {
      rot[0] += 0.16;
    } else if (mode === 'fling') {
      rot[0] += vel.x; rot[1] = clampLat(rot[1] - vel.y);
      vel.x *= 0.94; vel.y *= 0.94;
      if (Math.abs(vel.x) < 0.01 && Math.abs(vel.y) < 0.01) mode = (selectedIdx >= 0) ? 'idle' : 'auto';
    } else if (mode === 'fly' && fly) {
      var t = Math.min(1, (now - fly.t0) / fly.dur), e = ease(t);
      rot[0] = fly.from[0] + fly.dl * e;
      rot[1] = fly.from[1] + (fly.to[1] - fly.from[1]) * e;
      zoom   = fly.z0 + (fly.z1 - fly.z0) * e;
      if (t >= 1) {
        rot[0] = fly.to[0]; rot[1] = fly.to[1]; zoom = fly.z1;
        mode = fly.after; fly = null;
      }
    }
    draw();
    requestAnimationFrame(loop);
  }

  function startFly(toLng, toLat, z1, after){
    rot[0] = wrapLon(rot[0]);
    var to = [-toLng, -toLat, 0];
    var dl = wrapLon(to[0] - rot[0]);
    fly = { from: rot.slice(), to: to, dl: dl, z0: zoom, z1: z1, t0: performance.now(), dur: 1350, after: after };
    mode = 'fly';
  }

  // ---------- pointer interaction ----------
  var down = null, lastEv = null;
  function localXY(e){ var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function hitPin(x,y){
    var best = -1, bd = 18;
    SOURCES.forEach(function(s,i){
      if (!visible(s)) return;
      var p = pinXY(s), d = Math.hypot(p[0]-x, p[1]-y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  canvas.addEventListener('pointerdown', function(e){
    canvas.setPointerCapture(e.pointerId);
    var p = localXY(e);
    down = { x:p[0], y:p[1], moved:0 };
    lastEv = { x:e.clientX, y:e.clientY, t:performance.now() };
    vel = {x:0,y:0}; fly = null; mode = 'drag';
    canvas.classList.add('ccc-dragging'); tip.style.opacity = 0;
  });
  canvas.addEventListener('pointermove', function(e){
    var p = localXY(e);
    if (!down) {
      var h = hitPin(p[0], p[1]);
      canvas.classList.toggle('ccc-pin', h >= 0);
      if (h >= 0) { tip.textContent = SOURCES[h].flag+' '+SOURCES[h].name; var pp = pinXY(SOURCES[h]); tip.style.left = pp[0]+'px'; tip.style.top = pp[1]+'px'; tip.style.opacity = 1; }
      else tip.style.opacity = 0;
      return;
    }
    var dx = e.clientX - lastEv.x, dy = e.clientY - lastEv.y;
    down.moved += Math.abs(dx) + Math.abs(dy);
    var k = 57.2958 / (R * zoom);           // surface follows the finger
    rot[0] += dx * k; rot[1] = clampLat(rot[1] - dy * k);
    vel.x = 0.55*vel.x + 0.45*dx*k; vel.y = 0.55*vel.y + 0.45*dy*k;
    lastEv = { x:e.clientX, y:e.clientY, t:performance.now() };
  });
  function release(e){
    if (!down) return;
    canvas.classList.remove('ccc-dragging');
    var wasClick = down.moved < 6, p = localXY(e);
    var idle = performance.now() - lastEv.t;
    down = null;
    if (wasClick) {
      var h = hitPin(p[0], p[1]);
      if (h >= 0) { flyTo(h); return; }
      mode = (selectedIdx >= 0) ? 'idle' : 'auto';
      return;
    }
    if (idle > 90) { vel = {x:0,y:0}; }
    mode = 'fling';
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', function(){ if(!down) tip.style.opacity = 0; });

  // ---------- selection ----------
  function flyTo(idx){
    selectedIdx = idx;
    var s = SOURCES[idx];
    document.querySelectorAll('.ccc-row').forEach(function(el,i){ el.classList.toggle('active', i===idx); });
    tip.style.opacity = 0;
    startFly(s.lng, s.lat, 1.55, 'idle');
    showGemPanel(idx);
    document.getElementById('cccGlobeWrap').scrollIntoView({behavior:'smooth', block:'center'});
  }
  function reset(){
    selectedIdx = -1;
    document.querySelectorAll('.ccc-row').forEach(function(el){ el.classList.remove('active'); });
    fly = { from: rot.slice(), to: [wrapLon(rot[0]), -18, 0], dl: 0, z0: zoom, z1: 1, t0: performance.now(), dur: 900, after: 'auto' };
    rot[0] = wrapLon(rot[0]);
    mode = 'fly';
  }
  window.cccFly = flyTo;
  window.CCCGlobe = { flyTo: flyTo, reset: reset, _proj: proj, _rot: rot, _sources: SOURCES, _state: function(){ return {mode:mode, zoom:zoom, rot:rot.slice(), cx:cx, cy:cy}; } };

  // side-by-side layout: wrap country list + gem panel
  (function(){
    var l = document.getElementById('cccList'), p = document.getElementById('cccGemPanel');
    if (l && p && !l.parentNode.classList.contains('ccc-split')) {
      var w = document.createElement('div'); w.className = 'ccc-split';
      l.parentNode.insertBefore(w, l); w.appendChild(l); w.appendChild(p);
    }
  })();

  // list
  document.getElementById('cccList').innerHTML = SOURCES.map(function(s,i){
    return '<div class="ccc-row" onclick="cccFly('+i+')">'
      +'<span class="ccc-flag">'+s.flag+'</span>'
      +'<div class="ccc-info"><div class="ccc-cname">'+s.name+'</div>'
      +'<div class="ccc-gems">'+s.gems.join(', ')+'</div>'
      +'<div class="ccc-dealer">'+s.dealer+'</div></div></div>';
  }).join('');

  window.addEventListener('resize', function(){ resize(); });
  resize();
  looping = true; requestAnimationFrame(loop);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function(en){
      onScreen = en[0].isIntersecting;
      if (onScreen && !looping) { looping = true; requestAnimationFrame(loop); }
    }).observe(wrap);
  }
})();

function showGemPanel(i){
  var s = SOURCES[i];
  document.getElementById('cccPanelTitle').textContent = s.flag+' '+s.name+' — '+s.dealer;
  document.getElementById('cccGemGrid').innerHTML = s.gems.map(function(g){
    var info = GEMS[g] || {icon:'💎', color:'Precious stone'};
    return '<div class="ccc-gem-card" onclick="cccOpenGem(\''+g.replace(/'/g,"\\'")+'\')">'
      +'<div class="ccc-gem-icon">'+info.icon+'</div>'
      +'<div class="ccc-gem-name">'+g+'</div>'
      +'<div class="ccc-gem-color">'+info.color+'</div></div>';
  }).join('');
  document.getElementById('cccGemPanel').classList.add('open');
}
var posterToken = 0;
function showPoster(g){
  var box = document.querySelector('#cccGemModal .ccc-modal-box');
  var pw = document.getElementById('cccMPoster');
  if (!pw) {
    pw = document.createElement('a');
    pw.id = 'cccMPoster'; pw.className = 'ccc-poster'; pw.target = '_blank'; pw.rel = 'noopener';
    pw.innerHTML = '<img alt=""><span>🔍 Tap to open the poster full size</span>';
    box.insertBefore(pw, box.querySelector('.ccc-modal-section'));
  }
  pw.style.display = 'none';
  var slug = g.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  var url = 'posters/' + slug + '.jpg';
  var token = ++posterToken, probe = new Image();
  probe.onload = function(){
    if (token !== posterToken) return;
    var img = pw.querySelector('img'); img.alt = g + ' poster'; img.src = url; pw.href = url; pw.style.display = 'block';
  };
  probe.onerror = function(){ if (token === posterToken) pw.style.display = 'none'; };
  probe.src = url;
}
function openGem(g){
  var info = GEMS[g]; if(!info) return;
  showPoster(g);
  document.getElementById('cccMIcon').textContent = info.icon;
  document.getElementById('cccMName').textContent = g;
  document.getElementById('cccMSub').textContent = info.color;
  document.getElementById('cccMHistory').textContent = info.history;
  document.getElementById('cccMSpiritual').textContent = info.spiritual;
  document.getElementById('cccMAstro').textContent = info.astro;
  var m = info.astro.match(/(January|February|March|April|May|June|July|August|September|October|November|December)/);
  var tags = [info.color.split(',')[0]];
  if (m) tags.push('Birthstone: '+m[0]);
  document.getElementById('cccMTags').innerHTML = tags.map(function(t){ return '<span class="ccc-tag">'+t+'</span>'; }).join('');
  document.getElementById('cccGemModal').classList.add('open');
}
function closeGem(){ document.getElementById('cccGemModal').classList.remove('open'); }
document.getElementById('cccGemModal').addEventListener('click', function(e){ if(e.target===this) closeGem(); });

window.cccOpenGem = openGem; window.cccCloseGem = closeGem; window.CCCGEMS = GEMS;
})();
