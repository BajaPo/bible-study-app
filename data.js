// Fixed content: books, study methods, page templates, topics, verse of the day.

// name | chapters | short forms people type
const BOOKS = `Genesis|50|gen ge gn
Exodus|40|ex exo exod
Leviticus|27|lev lv
Numbers|36|num nm nb
Deuteronomy|34|deut dt deu
Joshua|24|josh jos
Judges|21|judg jdg jgs
Ruth|4|ru rth
1 Samuel|31|1sam 1sa 1sm
2 Samuel|24|2sam 2sa 2sm
1 Kings|22|1kgs 1ki 1kin
2 Kings|25|2kgs 2ki 2kin
1 Chronicles|29|1chr 1ch 1chron
2 Chronicles|36|2chr 2ch 2chron
Ezra|10|ezr
Nehemiah|13|neh ne
Esther|10|est esth
Job|42|jb
Psalms|150|ps psa psalm pss
Proverbs|31|prov pr prv pro
Ecclesiastes|12|eccl ecc ec
Song of Solomon|8|song sos songofsongs ss songs
Isaiah|66|isa is isiah
Jeremiah|52|jer je
Lamentations|5|lam la
Ezekiel|48|ezek eze ezk
Daniel|12|dan dn da
Hosea|14|hos ho
Joel|3|jl joe
Amos|9|am
Obadiah|1|obad ob oba
Jonah|4|jon jnh
Micah|7|mic mc
Nahum|3|nah na
Habakkuk|3|hab hb
Zephaniah|3|zeph zep zp
Haggai|2|hag hg
Zechariah|14|zech zec zc
Malachi|4|mal ml
Matthew|28|matt mt mat
Mark|16|mk mrk mar
Luke|24|lk luk
John|21|jn jhn joh
Acts|28|ac act
Romans|16|rom ro rm
1 Corinthians|16|1cor 1co
2 Corinthians|13|2cor 2co
Galatians|6|gal ga
Ephesians|6|eph ephes
Philippians|4|phil php pp
Colossians|4|col
1 Thessalonians|5|1thess 1th 1thes
2 Thessalonians|3|2thess 2th 2thes
1 Timothy|6|1tim 1ti
2 Timothy|4|2tim 2ti
Titus|3|tit ti
Philemon|1|philem phm pm
Hebrews|13|heb
James|5|jas jm jam
1 Peter|5|1pet 1pe 1pt
2 Peter|3|2pet 2pe 2pt
1 John|5|1jn 1jo 1joh 1jhn
2 John|1|2jn 2jo 2joh 2jhn
3 John|1|3jn 3jo 3joh 3jhn
Jude|1|jud jd
Revelation|22|rev re rv revelations`.split('\n').map((l, i) => {
  const [name, ch, ab] = l.split('|');
  return { i, name, ch: +ch, ab: ab.split(' '), key: name.toLowerCase().replace(/ /g, '') };
});

// The Bible text ships as 8 files per translation; each file starts at one of these books.
const PARTS = [0, 3, 8, 12, 18, 23, 32, 43];
const TRANSLATIONS = { bsb: ['BSB', 'Berean Standard Bible'], kjv: ['KJV', 'King James Version'] };

// The study methods from the notebook's Bible Study Methods page, plus its own insert page.
const METHODS = {
  page: { name: 'Notebook page', hint: 'Your study insert', fields: [
    ['quoted', 'Passage quoted', 'area'], ['sections', 'Sections read', 'area'], ['themes', 'Themes / message', 'area'],
    ['learn', 'Learnings', 'big'], ['apply', 'Application & prayer', 'big']] },
  soap: { name: 'SOAP', hint: 'Scripture, Observation, Application, Prayer', fields: [
    ['quoted', 'Scripture', 'area', 'Write out the verse that stood out.'], ['observe', 'Observation', 'area', 'What is happening? What do you notice?'],
    ['application', 'Application', 'area', 'What does this change for you today?'], ['prayer', 'Prayer', 'area']] },
  reap: { name: 'REAP', hint: 'Read, Examine, Apply, Pray', fields: [
    ['sections', 'Read', 'area', 'What did you read?'], ['observe', 'Examine', 'area', 'What does it say, and what does it mean?'],
    ['application', 'Apply', 'area'], ['prayer', 'Pray', 'area']] },
  aeiou: { name: 'AEIOU', hint: 'Ask, Emphasize, In your own words, Other scriptures, Use it', fields: [
    ['ask', 'Ask questions', 'area'], ['emph', 'Emphasize key words', 'area'], ['own', 'In your own words', 'area'],
    ['other', 'Other related scriptures', 'area'], ['application', 'Use it and apply it', 'area']] },
  five: { name: "The 5 W's", hint: 'Who, What, When, Where, Why', fields: [
    ['who', 'Who', 'area', 'Who wrote it, who is in it, who is it for?'], ['what', 'What', 'area'], ['when', 'When', 'area'], ['where', 'Where', 'area'], ['why', 'Why', 'area']] }
};

// Every kind of page you can write on. Field: [key, label, kind, hint]
const TYPES = {
  study: { one: 'Bible study', many: 'Bible Study', add: 'New study page', icon: 'pen', empty: 'Start a page from here, or tap a verse while reading and choose Write note.',
    fields: [['title', 'Title', 'title'], ['date|passage', 'Date|Passage', 'date|text'], ['source', 'Source', 'text', 'Bible, book, class or video you studied from']] },
  sermon: { one: 'Sermon notes', many: 'Sermon Notes', add: 'New sermon notes', icon: 'mic', empty: 'Open a new page before the service starts. It saves as you type.',
    fields: [['title', 'Sermon title', 'title'], ['date|church', 'Date|Church & pastor', 'date|text'], ['key', 'Key points', 'area'], ['notes', 'Sermon notes', 'big'], ['deeper', 'Scripture references / deeper study', 'area']] },
  verse: { one: 'Favorite verse', many: 'Favorite Verses', add: 'Add a verse', icon: 'heart', empty: 'While reading, tap a verse and choose Save verse.',
    fields: [['ref', 'Verse', 'title', 'Type a reference like John 3:16'], ['note', 'Why it matters to you', 'area']] },
  story: { one: 'Favorite story', many: 'Stories', add: 'Add a story', icon: 'book', empty: 'Keep the stories you go back to, like Ruth and Naomi or Daniel in the lions’ den.',
    fields: [['title', 'Story', 'title'], ['passage', 'Where to find it', 'text', 'For example, Daniel 6'], ['body', 'What it says to you', 'big']] },
  quote: { one: 'Quote', many: 'Favorite Quotes', add: 'Add a quote', icon: 'quote', empty: 'Save lines from sermons, books and devotionals.',
    fields: [['body', 'Quote', 'area'], ['who', 'Who said it', 'text'], ['source', 'Where it’s from', 'text']] },
  guide: { one: 'Study guide', many: 'Study Guides', add: 'New study guide', icon: 'list', empty: 'Paste in a guide you’re working through, or write your own outline.',
    fields: [['title', 'Guide title', 'title'], ['source', 'Source or link', 'text'], ['body', 'Guide', 'big'], ['answers', 'My answers & notes', 'big']] },
  journal: { one: 'Journal entry', many: 'Journal', add: 'New journal entry', icon: 'pen', empty: 'Prayers, thanks, questions, whatever is on your heart.',
    fields: [['title', 'Title', 'title'], ['date', 'Date', 'date'], ['body', 'Entry', 'big'], ['prayer', 'Prayer', 'area']] },
  plan: { one: 'Devotional plan', many: 'Devotional Plans', add: 'New plan', icon: 'cal', empty: 'Add a plan with its start and end dates. The days you check off count toward it.',
    fields: [['title', 'Plan title', 'title'], ['start|end', 'Start date|End date', 'date|date'], ['source', 'Source or link', 'text'], ['body', 'Notes & takeaways', 'big']] },
  book: { one: 'Book page', many: 'Books of the Bible',
    fields: [['author', 'Author & audience', 'area'], ['themes', 'Themes & major stories', 'big'], ['remember', 'Scriptures to remember', 'area']] }
};

const TOPICS = {
  'Anxiety': 'Philippians 4:6-7; 1 Peter 5:6-7; Matthew 6:34; Psalm 94:19; Isaiah 41:10; John 14:27',
  'Strength': 'Isaiah 40:31; Philippians 4:13; Psalm 46:1; 2 Corinthians 12:9-10; Ephesians 6:10; Nehemiah 8:10',
  'Hope': 'Romans 15:13; Jeremiah 29:11; Lamentations 3:22-24; Romans 8:24-25; Hebrews 11:1; Psalm 42:11',
  'Love': '1 Corinthians 13:4-8; John 3:16; Romans 5:8; 1 John 4:7-8; Romans 8:38-39; John 15:12-13',
  'Forgiveness': '1 John 1:9; Ephesians 4:32; Colossians 3:13; Psalm 103:10-12; Matthew 6:14-15; Isaiah 1:18',
  'Wisdom': 'James 1:5; Proverbs 3:5-6; Proverbs 9:10; Colossians 3:16; Psalm 119:105; Proverbs 2:6',
  'Peace': 'John 16:33; Isaiah 26:3; Colossians 3:15; Psalm 4:8; Romans 5:1; Numbers 6:24-26',
  'Grief': 'Psalm 34:18; Matthew 5:4; Revelation 21:4; Psalm 23:4; 2 Corinthians 1:3-4; John 11:25-26',
  'Gratitude': '1 Thessalonians 5:16-18; Psalm 107:1; Psalm 100:4-5; James 1:17; Colossians 3:17; Psalm 118:24',
  'Courage': 'Joshua 1:9; Deuteronomy 31:6; Psalm 27:1; 2 Timothy 1:7; Psalm 56:3-4; 1 Corinthians 16:13',
  'Faith': 'Hebrews 11:6; Romans 10:17; Mark 11:22-24; 2 Corinthians 5:7; James 2:17; Ephesians 2:8-9',
  'Work & purpose': 'Colossians 3:23-24; Ephesians 2:10; Proverbs 16:3; Romans 8:28; Galatians 6:9; Psalm 90:17'
};

const DAILY = `Psalm 118:24; Lamentations 3:22-23; Proverbs 3:5-6; Isaiah 40:31; Philippians 4:6-7; Joshua 1:9; Romans 8:28; Psalm 46:10; Matthew 11:28; John 15:5; Psalm 119:105; Micah 6:8; Romans 12:2; Galatians 5:22-23; Psalm 23:1-3; 2 Timothy 1:7; Hebrews 12:1-2; James 1:2-4; Isaiah 43:2; John 8:12; Psalm 27:1; Ephesians 3:20-21; Colossians 3:12; Matthew 6:33; Psalm 139:14; 1 John 4:19; Romans 15:13; Psalm 51:10; Isaiah 26:3; Zephaniah 3:17; 2 Corinthians 5:17; Psalm 37:4; John 14:6; Proverbs 16:9; Psalm 121:1-2; Hebrews 4:16; 1 Corinthians 10:13`.split('; ');

const ICONS = {
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', book: '<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2z"/><path d="M12 6v14"/>',
  find: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>', notes: '<path d="M6 3h13v18H6z"/><path d="M3 7h4M3 12h4M3 17h4M11 8h5M11 12h5"/>',
  cal: '<path d="M4 6h16v15H4zM4 11h16M8 3v5M16 3v5"/><path d="M9 16l2 2 4-4"/>', pen: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  mic: '<path d="M4 20h16M7 20V9h10v11M12 9V3M9.5 5.5h5"/>', heart: '<path d="M12 20S4 15 4 9.200A4.200 4.200 0 0112 7a4.200 4.200 0 018 2.200C20 15 12 20 12 20z"/>',
  quote: '<path d="M4 17c3 0 5-2 5-6V6H4v6h5M14 17c3 0 5-2 5-6V6h-5v6h5"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', down: '<path d="M6 9l6 6 6-6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 13l4 4L19 7"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
