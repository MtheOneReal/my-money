// English / Khmer. English is written in the app itself; this file turns it into Khmer.
// Language is saved per device.

export function getLang() { try { return localStorage.getItem('lang') === 'km' ? 'km' : 'en'; } catch (e) { return 'en'; } }
export function setLang(l) { try { localStorage.setItem('lang', l); } catch (e) {} document.documentElement.lang = l === 'km' ? 'km' : 'en'; }
document.documentElement.lang = getLang() === 'km' ? 'km' : 'en';

// ---------- Dates (Khmer names written out so every phone shows them the same) ----------
const MONTHS_EN_S = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_EN_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_KM = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
const DAYS_KM = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];

// "Thu Dec 3" (+ ", 2025" when not this year)
export function fmtDay(d, withWeekday = true) {
  const yr = d.getFullYear() !== new Date().getFullYear();
  if (getLang() === 'km') return `${withWeekday ? DAYS_KM[d.getDay()] + ' ' : ''}${d.getDate()} ${MONTHS_KM[d.getMonth()]}${yr ? ' ' + d.getFullYear() : ''}`;
  return `${withWeekday ? DAYS_EN[d.getDay()] + ' ' : ''}${MONTHS_EN_S[d.getMonth()]} ${d.getDate()}${yr ? ', ' + d.getFullYear() : ''}`;
}
// "1 Dec" style used for "Added" (+ year when not this year)
export function fmtDayShort(d) {
  const yr = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  return getLang() === 'km' ? `${d.getDate()} ${MONTHS_KM[d.getMonth()]}${yr}` : `${d.getDate()} ${MONTHS_EN_S[d.getMonth()]}${yr}`;
}
export function fmtMonth(y, m) { return getLang() === 'km' ? `${MONTHS_KM[m]} ${y}` : `${MONTHS_EN_L[m]} ${y}`; }
export function fmtMonthShort(d) { return getLang() === 'km' ? `${MONTHS_KM[d.getMonth()]} ${d.getFullYear()}` : `${MONTHS_EN_S[d.getMonth()]} ${d.getFullYear()}`; }

// ---------- Exact phrases ----------
const KM = {
  'Hide conversation': 'លាក់ការជជែក',
  'What my advisors know about me': 'អ្វីដែលអ្នកប្រឹក្សាដឹងអំពីខ្ញុំ', 'Nothing yet. They add notes here when you tell them things in chat.': 'មិនទាន់មាន។ ពួកគេនឹងកត់ត្រានៅទីនេះ ពេលអ្នកប្រាប់ពួកគេក្នុងការជជែក។',
  'Add': 'បន្ថែម', 'Both Claude and Gemini read these every time. Edit or delete anything that\'s wrong.': 'Claude និង Gemini អានទាំងនេះរាល់ពេល។ កែ ឬលុបអ្វីដែលខុស។',
  'Telegram': 'Telegram', 'Linked to your Telegram': 'បានភ្ជាប់ទៅ Telegram របស់អ្នក', 'Unlink': 'ផ្តាច់', 'Morning tips in': 'គន្លឹះពេលព្រឹកជា', 'Link Telegram': 'ភ្ជាប់ Telegram', 'Link': 'ភ្ជាប់',
  'Chat with your Claude and Gemini bots there. They also send today\'s tips at 6:30.': 'ជជែកជាមួយ bot Claude និង Gemini របស់អ្នកនៅទីនោះ។ ពួកវាក៏ផ្ញើគន្លឹះថ្ងៃនេះម៉ោង 6:30 ផងដែរ។',
  'Send any message to your Claude or Gemini bot. It replies with a 6-digit code; enter it here.': 'ផ្ញើសារណាមួយទៅ bot Claude ឬ Gemini។ វានឹងឆ្លើយជាលេខកូដ 6 ខ្ទង់ សូមបញ្ចូលនៅទីនេះ។',
  'Delete note': 'លុបកំណត់ត្រា', 'Note': 'កំណត់ត្រា', 'You': 'អ្នក',
  'Savings goals': 'គោលដៅសន្សំ', 'Update': 'កែប្រែ', 'Goal reached': 'សម្រេចគោលដៅហើយ', 'Savings goal': 'គោលដៅសន្សំ',
  'My money goals': 'គោលដៅលុយរបស់ខ្ញុំ', 'No goals yet.': 'មិនទាន់មានគោលដៅ។', 'Add a goal': 'បន្ថែមគោលដៅ', 'Target $': 'គោលដៅ $', 'Saved so far $': 'សន្សំបានហើយ $', 'By': 'ត្រឹម', 'Remove goal': 'លុបគោលដៅ',
  'How much risk are you comfortable with?': 'តើអ្នកអាចទទួលយកហានិភ័យកម្រិតណា?', 'How much do you know about investing?': 'តើអ្នកដឹងអំពីការវិនិយោគប៉ុណ្ណា?',
  'Low': 'ទាប', 'Medium': 'មធ្យម', 'High': 'ខ្ពស់', 'Not sure yet': 'មិនទាន់ច្បាស់', 'New to it': 'ទើបចាប់ផ្តើម', 'Some': 'បន្តិចបន្តួច', 'Experienced': 'មានបទពិសោធន៍',
  'Both money advisors read this to give saving and investing tips that fit you.': 'អ្នកប្រឹក្សាលុយទាំងពីរអានព័ត៌មាននេះ ដើម្បីផ្តល់គន្លឹះសន្សំ និងវិនិយោគដែលសមនឹងអ្នក។',
  'Open bigger chat': 'បើកការជជែកធំ',
  'Chat': 'ជជែក', 'Money chat': 'ជជែករឿងលុយ', 'About this tip': 'អំពីគន្លឹះនេះ', 'Ask about this tip…': 'សួរអំពីគន្លឹះនេះ…', 'Close': 'បិទ', 'Send': 'ផ្ញើ',
  'Still waiting. Is your Mac mini on? It answers when it is.': 'កំពុងរង់ចាំ។ តើ Mac mini របស់អ្នកបើកឬទេ? វានឹងឆ្លើយពេលបើក។',
  'Couldn’t answer that one. Try asking again.': 'មិនអាចឆ្លើយបាន។ សូមសួរម្តងទៀត។',
  'Money tip': 'គន្លឹះលុយ', 'Money tips': 'គន្លឹះលុយ', 'Next tips': 'គន្លឹះបន្ទាប់', 'Helpful?': 'មានប្រយោជន៍ទេ?', 'Next tip': 'គន្លឹះបន្ទាប់', 'Helpful': 'មានប្រយោជន៍', 'Not helpful': 'គ្មានប្រយោជន៍',
  'Show fewer': 'បង្ហាញតិចជាង', 'Show all categories': 'បង្ហាញប្រភេទទាំងអស់',
  'Sorted by next date · hold to move': 'តម្រៀបតាមថ្ងៃបន្ទាប់ · ចុចឱ្យជាប់ដើម្បីផ្លាស់ទី', 'Your order · Sort by date': 'លំដាប់របស់អ្នក · តម្រៀបតាមថ្ងៃ',
  'Billed through': 'បង់តាម', 'App Store': 'App Store', 'Play Store': 'Play Store', 'Website': 'គេហទំព័រ', 'Not set': 'មិនទាន់កំណត់', "Manage or cancel on the company's own website.": 'គ្រប់គ្រង ឬបោះបង់នៅលើគេហទំព័ររបស់ក្រុមហ៊ុន។',

  // Paid from, payback forecast, business cash
  'Paid from': 'បង់ពី', 'Personal money': 'លុយផ្ទាល់ខ្លួន', 'Business money': 'លុយអាជីវកម្ម', 'personal money': 'លុយផ្ទាល់ខ្លួន', 'business money': 'លុយអាជីវកម្ម',
  'Comes out of your Free to spend this month.': 'ដកចេញពីលុយអាចចាយបានរបស់អ្នកខែនេះ។', 'To business (your money)': 'ទៅអាជីវកម្ម (លុយរបស់អ្នក)',
  'Personal money only. Profit share stays in the business; only your own money put into the business is counted here.': 'សម្រាប់លុយផ្ទាល់ខ្លួនប៉ុណ្ណោះ។ ប្រាក់ចំណេញនៅក្នុងអាជីវកម្ម មានតែលុយផ្ទាល់ខ្លួនដែលដាក់ចូលអាជីវកម្មប៉ុណ្ណោះដែលរាប់នៅទីនេះ។',
  'Payback forecast': 'ការព្យាករណ៍ការទទួលដើមវិញ', 'Fully paid back': 'បានមកវិញគ្រប់ចំនួន', "You've got back everything you put in.": 'អ្នកបានទទួលមកវិញគ្រប់ចំនួនដែលបានដាក់ចូល។',
  'The forecast appears after your first profit share.': 'ការព្យាករណ៍នឹងបង្ហាញបន្ទាប់ពីប្រាក់ចំណេញលើកដំបូង។', 'Average profit share': 'ប្រាក់ចំណេញមធ្យម', 'Still to get back': 'នៅត្រូវទទួលមកវិញ',
  'Business cash': 'សាច់ប្រាក់អាជីវកម្ម', 'Profit share kept in the business and not spent yet.': 'ប្រាក់ចំណេញដែលទុកក្នុងអាជីវកម្ម និងមិនទាន់ចាយ។', 'Profit share received': 'ប្រាក់ចំណេញបានទទួល',
  'Paid from business money': 'បង់ពីលុយអាជីវកម្ម', 'Paid from your personal money': 'បង់ពីលុយផ្ទាល់ខ្លួន', 'until you get your money back · around': 'ទើបអ្នកទទួលដើមវិញ · ប្រហែល',
  'Personal money only. Business money in and out is on the Business page.': 'សម្រាប់លុយផ្ទាល់ខ្លួនប៉ុណ្ណោះ។ លុយចូល និងចេញរបស់អាជីវកម្មនៅទំព័រអាជីវកម្ម។',
  'All regular payments': 'ការបង់ប្រាក់ទៀងទាត់ទាំងអស់', 'Sorted by next date': 'តម្រៀបតាមថ្ងៃបន្ទាប់', 'Updated': 'បានកែ',

  // Pay month, regular payments, free to spend
  'Month starts on day': 'ខែចាប់ផ្តើមនៅថ្ងៃទី', 'Months run 1st to end of month.': 'ខែរាប់ពីថ្ងៃទី 1 ដល់ចុងខែ។', 'Pay month saved': 'បានរក្សាទុកខែប្រាក់ខែ', 'Months now run 1st to end of month': 'ឥឡូវខែរាប់ពីថ្ងៃទី 1 ដល់ចុងខែ',
  'Regular payments': 'ការបង់ប្រាក់ទៀងទាត់', 'Regular': 'ទៀងទាត់', 'Subscription': 'ការជាវ', 'Rent': 'ថ្លៃជួល', 'Loan': 'កម្ចី', 'Bill': 'វិក្កយបត្រ', 'Type': 'ប្រភេទ',
  'New regular payment': 'ការបង់ប្រាក់ទៀងទាត់ថ្មី', 'Edit regular payment': 'កែការបង់ប្រាក់ទៀងទាត់', 'Usual amount (estimate)': 'ចំនួនធម្មតា (ប៉ាន់ស្មាន)', 'Payment each time': 'ចំនួនបង់ម្តងៗ',
  'Amount left to pay today': 'ចំនួននៅសល់ត្រូវបង់គិតត្រឹមថ្ងៃនេះ', '· the app counts down each payment': '· កម្មវិធីនឹងដកចេញរាល់ពេលបង់', 'Next due date': 'ថ្ងៃត្រូវបង់បន្ទាប់', 'Next payment date': 'ថ្ងៃបង់បន្ទាប់',
  'On its due date the app reminds you on Home, and you type the real amount. Nothing is added by itself.': 'ដល់ថ្ងៃត្រូវបង់ កម្មវិធីរំលឹកនៅទំព័រដើម ហើយអ្នកវាយចំនួនពិត។ មិនបន្ថែមដោយស្វ័យប្រវត្តិទេ។',
  'Save subscription': 'រក្សាទុកការជាវ', 'Save rent': 'រក្សាទុកថ្លៃជួល', 'Save loan': 'រក្សាទុកកម្ចី', 'Save bill': 'រក្សាទុកវិក្កយបត្រ',
  'Paid off': 'បង់រួចរាល់', 'Loan paid off': 'កម្ចីបង់រួចរាល់', 'Due now · type the amount': 'ដល់ថ្ងៃបង់ · វាយចំនួន', 'Bills to pay': 'វិក្កយបត្រត្រូវបង់', 'Enter amount': 'វាយចំនួន', 'Skip': 'រំលង', 'Skipped until next time': 'បានរំលងដល់លើកក្រោយ', 'Due today': 'ដល់ថ្ងៃបង់ថ្ងៃនេះ',
  'Payment': 'ការបង់', 'Type · Repeats · Status': 'ប្រភេទ · ធ្វើឡើងវិញ · ស្ថានភាព',
  'Subscriptions, rent and loans are added to your expenses on their date. Bills remind you to type the amount.': 'ការជាវ ថ្លៃជួល និងកម្ចី ត្រូវបានបញ្ចូលទៅចំណាយនៅថ្ងៃរបស់វា។ វិក្កយបត្ររំលឹកអ្នកឱ្យវាយចំនួន។',
  'Nothing here yet. Tap': 'មិនទាន់មានអ្វីទេ។ ចុច', 'to add rent, a loan, a bill or a subscription like Netflix.': 'ដើម្បីបន្ថែមថ្លៃជួល កម្ចី វិក្កយបត្រ ឬការជាវដូចជា Netflix។',
  'Free to spend': 'អាចចាយបាន', 'Left to spend': 'នៅសល់សម្រាប់ចាយ', 'Left over': 'នៅសល់', 'Over by': 'លើស', 'No money in recorded for this month yet.': 'មិនទាន់មានប្រាក់ចូលសម្រាប់ខែនេះទេ។',
  'Business': 'អាជីវកម្ម', 'Other': 'ផ្សេងៗ',
  'Monthly': 'ប្រចាំខែ', 'Yearly': 'ប្រចាំឆ្នាំ', 'Active': 'សកម្ម', 'Paused': 'ផ្អាក', 'Cancelled': 'បានបោះបង់', 'No more renewals': 'លែងបន្តទៀតហើយ', 'Subscription': 'ការជាវ', 'Repeats · Status': 'ធ្វើឡើងវិញ · ស្ថានភាព', 'Amount': 'ចំនួន',
  'New here? Ask the app owner to add you.': 'អ្នកថ្មី? សូមសុំម្ចាស់កម្មវិធីបង្កើតគណនីឱ្យ។',

  // Backups
  'Monthly backups': 'ការបម្រុងទុកប្រចាំខែ', 'Download': 'ទាញយក', 'Back up now': 'បម្រុងទុកឥឡូវ', 'Back up': 'បម្រុងទុក', 'No backups yet.': 'មិនទាន់មានការបម្រុងទុកទេ។',
  'Backup saved': 'បានបម្រុងទុក', 'A full copy of your money is saved in your account once a month, automatically. The last 6 are kept. Download one as Excel any time.': 'ច្បាប់ចម្លងពេញលេញនៃលុយរបស់អ្នកត្រូវបានរក្សាទុកក្នុងគណនីរបស់អ្នកដោយស្វ័យប្រវត្តិរៀងរាល់ខែ។ រក្សាទុក 6 ចុងក្រោយ។ អាចទាញយកជា Excel បានគ្រប់ពេល។',

  // Category budgets
  'Budgets': 'ថវិកា', 'Edit': 'កែ', 'Set a budget per category': 'កំណត់ថវិកាតាមប្រភេទ', 'e.g. Food $150 a month: see where you overspend': 'ឧ. អាហារ $150 ក្នុងមួយខែ៖ មើលកន្លែងដែលចាយលើស',
  'Monthly budget': 'ថវិកាប្រចាំខែ', '· USD, leave empty for none': '· USD ទុកទទេប្រសិនបើគ្មាន', 'Budget saved': 'បានរក្សាទុកថវិកា', 'Budget removed': 'បានដកថវិកាចេញ',
  'Line = where you\'d be at an even pace today': 'បន្ទាត់ = កម្រិតដែលគួរចាយដល់ថ្ងៃនេះ', 'Even pace': 'ល្បឿនស្មើ',
  'Hold and drag to reorder entries': 'ចុចឱ្យជាប់ ហើយអូសដើម្បីប្តូរលំដាប់', 'Press and hold an entry in History, then move it within its day': 'ចុចឱ្យជាប់លើកំណត់ត្រាក្នុងប្រវត្តិ រួចផ្លាស់ទីក្នុងថ្ងៃដដែល',

  // Business chart
  'Put in vs got back': 'ដាក់ចូល និងទទួលមកវិញ', 'Paid back': 'បានសងមកវិញ', 'Running total': 'សរុបបូកបន្ត', 'Break-even': 'ចំណុចរួចដើម',
  '12 months': '12 ខែ', 'fully paid back': 'បានមកវិញគ្រប់ចំនួន', 'Put in': 'ដាក់ចូល', 'Got back': 'ទទួលមកវិញ',
  'Press and hold a category to move it': 'ចុចឱ្យជាប់លើប្រភេទដើម្បីផ្លាស់ទី', 'Order saved': 'បានរក្សាទុកលំដាប់', 'Drag to reorder': 'អូសដើម្បីប្តូរលំដាប់', 'Drag': 'អូស', 'to change the order. Tap a category to change its name, colour or icon, or to delete it. Hidden categories disappear from the Add screen but keep their past expenses.': 'ដើម្បីប្តូរលំដាប់។ ចុចលើប្រភេទដើម្បីប្តូរឈ្មោះ ពណ៌ ឬរូបតំណាង ឬលុប។ ប្រភេទដែលលាក់នឹងមិនបង្ហាញលើទំព័របន្ថែម ប៉ុន្តែចំណាយចាស់នៅរក្សាទុក។',

  // My 4 categories
  'Show my 4': 'បង្ហាញ 4 របស់ខ្ញុំ', 'Remove from my 4': 'ដកចេញពី 4 របស់ខ្ញុំ', 'Add to my 4': 'បន្ថែមទៅ 4 របស់ខ្ញុំ',
  'On the Add screen': 'នៅលើទំព័របន្ថែម', 'Show on the Add screen': 'បង្ហាញលើទំព័របន្ថែម', 'Keep at least one': 'ទុកយ៉ាងហោចណាស់មួយ',
  'You already have 4. Tap a star to remove one first': 'អ្នកមាន 4 រួចហើយ។ ចុចផ្កាយដើម្បីដកមួយចេញសិន',
  'Tap the star to choose the': 'ចុចផ្កាយដើម្បីជ្រើស', '4 categories': 'ប្រភេទ 4', 'on the Add screen. The rest are under': 'នៅលើទំព័របន្ថែម។ ប្រភេទផ្សេងទៀតនៅក្នុង', 'All categories': 'ប្រភេទទាំងអស់',

  // Sub categories
  'None': 'គ្មាន', 'New': 'ថ្មី', 'Add sub category': 'បន្ថែមប្រភេទរង', 'New sub category': 'ប្រភេទរងថ្មី', 'e.g. Breakfast': 'ឧ. អាហារពេលព្រឹក',
  'Sub category': 'ប្រភេទរង', 'Sub categories': 'ប្រភេទរង', 'No sub category': 'គ្មានប្រភេទរង', 'All sub categories': 'ប្រភេទរងទាំងអស់',
  '· for digging in, not shown on charts': '· សម្រាប់មើលលម្អិត មិនបង្ហាញលើក្រាហ្វ', 'New, e.g. Breakfast': 'ថ្មី ឧ. អាហារពេលព្រឹក',
  'Sub category added': 'បានបន្ថែមប្រភេទរង', 'Sub category renamed': 'បានប្តូរឈ្មោះប្រភេទរង', 'Sub category deleted': 'បានលុបប្រភេទរង',
  'That sub category already exists': 'ប្រភេទរងនេះមានរួចហើយ', 'Show all': 'បង្ហាញទាំងអស់', 'Sub category name': 'ឈ្មោះប្រភេទរង',
  'Add': 'បន្ថែម', 'Add an expense or income (N · I for income)': 'បន្ថែមចំណាយ ឬចំណូល (N · I សម្រាប់ចំណូល)', 'Add expense or income': 'បន្ថែមចំណាយ ឬចំណូល',

  // Expense | Income switch
  'Expense': 'ចំណាយ', 'Income': 'ចំណូល', 'Type': 'ប្រភេទ', 'Save income': 'រក្សាទុកចំណូល', 'Income saved': 'បានរក្សាទុកចំណូល',
  'Save expense · Enter ↵': 'រក្សាទុកចំណាយ · Enter ↵', 'Save income · Enter ↵': 'រក្សាទុកចំណូល · Enter ↵',
  'Delete income': 'លុបចំណូល', '+ Add an income category': '+ បន្ថែមប្រភេទចំណូល', 'e.g. Rent received': 'ឧ. ប្រាក់ជួលទទួលបាន',
  'Add another category of the same type first, then you can delete this one.': 'សូមបន្ថែមប្រភេទផ្សេងទៀតដែលដូចគ្នាជាមុនសិន ទើបអាចលុបមួយនេះបាន។',
  'Add an income category first (Settings → Categories).': 'សូមបន្ថែមប្រភេទចំណូលជាមុនសិន (ការកំណត់ → ប្រភេទ)។',

  // Income, insights, trend, colours
  'Money in': 'ប្រាក់ចូល', 'Money out': 'ប្រាក់ចេញ', 'Money in & out': 'ប្រាក់ចូល និងចេញ', 'Add income': 'បន្ថែមចំណូល', '+ Add income': '+ បន្ថែមចំណូល',
  'Left this month': 'នៅសល់ខែនេះ', 'Spent more than came in': 'ចំណាយច្រើនជាងប្រាក់ចូល',
  'See money in, money out and what\'s left each month.': 'មើលប្រាក់ចូល ប្រាក់ចេញ និងប្រាក់នៅសល់ប្រចាំខែ។',
  'Money in includes salary, bonus, other income and business profit share.': 'ប្រាក់ចូលរួមមាន ប្រាក់ខែ ប្រាក់រង្វាន់ ចំណូលផ្សេងៗ និងចំណែកប្រាក់ចំណេញពីអាជីវកម្ម។',
  'Salary': 'ប្រាក់ខែ', 'Bonus': 'ប្រាក់រង្វាន់', 'Other income': 'ចំណូលផ្សេងៗ', 'Save money in': 'រក្សាទុកប្រាក់ចូល', 'Money in saved': 'បានរក្សាទុកប្រាក់ចូល',
  'Last 6 months': '6 ខែចុងក្រោយ', 'Out': 'ចេញ', 'In': 'ចូល', 'Custom colour': 'ពណ៌ផ្ទាល់ខ្លួន',
  'House colour on Home charts': 'ពណ៌ផ្ទះលើក្រាហ្វទំព័រដើម', 'Business colour on Home charts': 'ពណ៌អាជីវកម្មលើក្រាហ្វទំព័រដើម',
  // Navigation
  'Home': 'ទំព័រដើម', 'History': 'ប្រវត្តិ', 'House': 'ផ្ទះ', 'Business': 'អាជីវកម្ម', 'Projects': 'គម្រោង',
  'Subscriptions': 'ការជាវ', 'Settings': 'ការកំណត់', 'My Expenses': 'ចំណាយរបស់ខ្ញុំ', 'My Money': 'លុយរបស់ខ្ញុំ', 'Add expense': 'បន្ថែមចំណាយ',
  'Synced': 'បានធ្វើសមកាលកម្ម', 'Connecting…': 'កំពុងភ្ជាប់…', 'Offline': 'គ្មានអ៊ីនធឺណិត', 'changes sync later': 'នឹងធ្វើសមកាលកម្មពេលក្រោយ',
  'Loading…': 'កំពុងផ្ទុក…', 'Loading\u2026': 'កំពុងផ្ទុក…',

  // Books, payments, currency
  'Personal': 'ផ្ទាល់ខ្លួន', 'All books': 'គ្រប់ផ្នែក', 'Book': 'ផ្នែក', 'Which book': 'ផ្នែកណា',
  'Cash': 'សាច់ប្រាក់', 'Bank': 'ធនាគារ', 'Credit card': 'កាតឥណទាន', 'Paid with': 'បង់ដោយ', 'Any payment': 'គ្រប់ការបង់ប្រាក់',
  'On credit card this month': 'បង់ដោយកាតឥណទានខែនេះ',
  'USD $': 'USD $', 'Riel ៛': 'រៀល ៛', 'Riel': 'រៀល', 'Currency': 'រូបិយប័ណ្ណ', 'Main currency': 'រូបិយប័ណ្ណគោល',
  'In riel': 'ជារៀល',

  // Home
  'Spent this month': 'ចំណាយខែនេះ', 'Spent': 'ចំណាយ', 'Total spent': 'ចំណាយសរុប', 'Total': 'សរុប', 'Chart type': 'ប្រភេទក្រាហ្វ', 'Bar chart': 'ក្រាហ្វរបារ', 'Donut chart': 'ក្រាហ្វរង្វង់', 'Put in': 'ដាក់ចូល', 'By category': 'តាមប្រភេទ', 'Recent': 'ថ្មីៗ', 'Recent expenses': 'ចំណាយថ្មីៗ',
  'See all': 'មើលទាំងអស់', 'business not counted': 'មិនរាប់អាជីវកម្ម', 'No spending here yet.': 'មិនទាន់មានចំណាយនៅឡើយ។',
  'No expenses yet. Tap': 'មិនទាន់មានចំណាយ។ ចុច', 'to add your first one.': 'ដើម្បីបន្ថែមលើកដំបូង។',
  'Previous month': 'ខែមុន', 'Next month': 'ខែបន្ទាប់', 'Quick add': 'បន្ថែមរហ័ស', 'Save · Enter ↵': 'រក្សាទុក · Enter ↵',
  'Note (optional)': 'កំណត់ចំណាំ (មិនចាំបាច់)', 'Type an amount first.': 'សូមវាយចំនួនទឹកប្រាក់ជាមុនសិន។',
  'Subscriptions this month': 'ការជាវខែនេះ', 'None added yet': 'មិនទាន់បានបន្ថែម',
  'House this month · included': 'ផ្ទះខែនេះ · រួមបញ្ចូល', 'Business this month · included': 'អាជីវកម្មខែនេះ · រួមបញ្ចូល',
  'Personal + House · USD': 'ផ្ទាល់ខ្លួន + ផ្ទះ · USD',

  // Dates
  'Today': 'ថ្ងៃនេះ', 'Yesterday': 'ម្សិលមិញ', 'Tomorrow': 'ថ្ងៃស្អែក', 'today': 'ថ្ងៃនេះ', 'tomorrow': 'ថ្ងៃស្អែក',
  'All time': 'គ្រប់ពេល', 'This month': 'ខែនេះ', 'all time': 'គ្រប់ពេល', 'this month': 'ខែនេះ', 'Date': 'កាលបរិច្ឆេទ',
  'Change date': 'ប្តូរកាលបរិច្ឆេទ', 'Month': 'ខែ', 'Year': 'ឆ្នាំ', 'Period': 'រយៈពេល',

  // History
  'Search notes': 'ស្វែងរកកំណត់ចំណាំ', 'All categories': 'គ្រប់ប្រភេទ', 'spent': 'ចំណាយ', 'received': 'ទទួលបាន',
  'No expenses match.': 'រកមិនឃើញចំណាយ។', 'No expenses here.': 'មិនមានចំណាយនៅទីនេះ។', 'Note': 'កំណត់ចំណាំ', 'Category': 'ប្រភេទ',
  'Amount': 'ចំនួនទឹកប្រាក់', 'Added': 'បានបន្ថែម', 'Edit': 'កែ', 'Delete': 'លុប',
  'Click a row to edit it. Hover a row to delete it.': 'ចុចលើជួរដើម្បីកែ។ ដាក់កណ្ដុរលើជួរដើម្បីលុប។',
  'subscription': 'ការជាវ',

  // Add / edit expense
  'Close': 'បិទ', 'Delete expense': 'លុបចំណាយ', 'Delete digit': 'លុបលេខ', 'Add a note (optional)': 'បន្ថែមកំណត់ចំណាំ (មិនចាំបាច់)',
  'Save expense': 'រក្សាទុកចំណាយ', 'Save changes': 'រក្សាទុកការកែប្រែ', 'Save profit share': 'រក្សាទុកចំណែកប្រាក់ចំណេញ',
  'Money in · profit share': 'ប្រាក់ចូល · ចំណែកប្រាក់ចំណេញ', 'Pick a category.': 'សូមជ្រើសរើសប្រភេទ។',

  // House
  'Homeland house': 'ផ្ទះនៅស្រុកកំណើត', 'Add house expense': 'បន្ថែមចំណាយផ្ទះ', 'By year': 'តាមឆ្នាំ',
  'See all house expenses': 'មើលចំណាយផ្ទះទាំងអស់', 'Import past house expenses': 'នាំចូលចំណាយផ្ទះពីមុន',
  'Add or import house expenses to see the years.': 'បន្ថែម ឬនាំចូលចំណាយផ្ទះ ដើម្បីមើលតាមឆ្នាំ។',

  // Business
  'My own money in the suits business': 'ប្រាក់ផ្ទាល់ខ្លួនរបស់ខ្ញុំក្នុងអាជីវកម្មឈុតបុរស', 'Add business entry': 'បន្ថែមក្នុងអាជីវកម្ម',
  'Got back': 'ទទួលវិញ', 'Net': 'សុទ្ធ', 'Record profit share': 'កត់ត្រាចំណែកប្រាក់ចំណេញ',
  'Add money I put in': 'បន្ថែមប្រាក់ដែលខ្ញុំដាក់ចូល', 'See all business entries': 'មើលទិន្នន័យអាជីវកម្មទាំងអស់',
  'Nothing yet.': 'មិនទាន់មាន។', 'Add what you put in and the profit share you get back.': 'បន្ថែមប្រាក់ដែលអ្នកដាក់ចូល និងចំណែកប្រាក់ចំណេញដែលអ្នកទទួលវិញ។',
  "You've got back": 'អ្នកបានទទួលវិញ', 'Project': 'គម្រោង', 'What I put in': 'ប្រាក់ដែលខ្ញុំដាក់ចូល',

  // Subscriptions
  'Add subscription': 'បន្ថែមការជាវ', 'Per month': 'ក្នុងមួយខែ', 'active': 'សកម្ម', 'Due soon': 'ជិតដល់ថ្ងៃបង់',
  'All subscriptions': 'ការជាវទាំងអស់', 'Sorted by next renewal': 'តម្រៀបតាមថ្ងៃបន្តបន្ទាប់', 'Paused and cancelled': 'បានផ្អាក និងបានបោះបង់',
  'Each renewal is added to your expenses on its billing date.': 'ការបន្តនីមួយៗ នឹងបញ្ចូលក្នុងចំណាយរបស់អ្នកនៅថ្ងៃបង់ប្រាក់។',
  'No subscriptions yet. Tap': 'មិនទាន់មានការជាវ។ ចុច', 'to add one, like Netflix or iCloud.': 'ដើម្បីបន្ថែម ដូចជា Netflix ឬ iCloud។',
  'Each renewal is added to your expenses automatically.': 'ការបន្តនីមួយៗ នឹងបញ្ចូលក្នុងចំណាយរបស់អ្នកដោយស្វ័យប្រវត្តិ។',
  'New subscription': 'ការជាវថ្មី', 'Edit subscription': 'កែការជាវ', 'Delete subscription': 'លុបការជាវ', 'Name': 'ឈ្មោះ',
  'e.g. Netflix': 'ឧ. Netflix', 'Repeats': 'ធ្វើឡើងវិញ', 'Monthly': 'ប្រចាំខែ', 'Yearly': 'ប្រចាំឆ្នាំ',
  'Next billing date': 'ថ្ងៃបង់ប្រាក់បន្ទាប់', 'Remind me': 'រំលឹកខ្ញុំ', '1 day before it renews (when you open the app)': '1 ថ្ងៃមុនបន្ត (ពេលអ្នកបើកកម្មវិធី)',
  'Status': 'ស្ថានភាព', 'Active': 'សកម្ម', 'Paused': 'បានផ្អាក', 'Cancelled': 'បានបោះបង់',
  'Paused or cancelled subscriptions stop adding expenses. Past renewals stay in your history.': 'ការជាវដែលបានផ្អាក ឬបោះបង់ នឹងឈប់បន្ថែមចំណាយ។ ការបន្តពីមុននៅតែមានក្នុងប្រវត្តិរបស់អ្នក។',
  'Save subscription': 'រក្សាទុកការជាវ', 'Type a name.': 'សូមវាយឈ្មោះ។', 'Type the amount.': 'សូមវាយចំនួនទឹកប្រាក់។', 'Pick the next billing date.': 'សូមជ្រើសថ្ងៃបង់ប្រាក់បន្ទាប់។',
  '/month': '/ខែ', '/year': '/ឆ្នាំ',

  // Import
  'Import past expenses': 'នាំចូលចំណាយពីមុន', 'Back': 'ត្រឡប់ក្រោយ', 'Import into': 'នាំចូលទៅក្នុង', 'Fill in the template': 'បំពេញគំរូ',
  'Excel': 'Excel', 'CSV': 'CSV', 'Choose your file': 'ជ្រើសរើសឯកសាររបស់អ្នក', '.xlsx, .xls or .csv': '.xlsx, .xls ឬ .csv',
  'Choose file': 'ជ្រើសរើសឯកសារ', 'Change': 'ប្តូរ', 'Check before import': 'ពិនិត្យមុននាំចូល', 'Put them in': 'ដាក់ពួកវាក្នុង',
  'Or add those categories in Settings first, then choose the file again.': 'ឬបន្ថែមប្រភេទទាំងនោះក្នុងការកំណត់ជាមុន រួចជ្រើសឯកសារម្តងទៀត។',
  'Or add one at a time with a past date': 'ឬបន្ថែមម្តងមួយៗ ដោយប្រើកាលបរិច្ឆេទពីមុន', 'Importing…': 'កំពុងនាំចូល…',
  'no category': 'គ្មានប្រភេទ', 'Expense': 'ចំណាយ',

  // Settings
  'Connection': 'ការភ្ជាប់', 'Connected': 'បានភ្ជាប់', 'Checking connection…': 'កំពុងពិនិត្យការភ្ជាប់…',
  'Can’t reach Firebase yet. Still trying…': 'មិនទាន់ភ្ជាប់ទៅ Firebase បាន។ កំពុងព្យាយាម…',
  'Appearance': 'រូបរាង', 'Theme': 'ស្បែក', 'Light': 'ភ្លឺ', 'Dark': 'ងងឹត', 'Auto': 'ស្វ័យប្រវត្តិ', 'Language': 'ភាសា',
  'Money': 'ប្រាក់', 'Riel rate': 'អត្រាប្តូររៀល', '(៛ for $1)': '(៛ ក្នុង $1)', 'Monthly budget': 'ថវិកាប្រចាំខែ', '($, Personal + House)': '($, ផ្ទាល់ខ្លួន + ផ្ទះ)',
  'Changing the rate only affects new expenses. Old ones keep the rate they were saved with.': 'ការប្តូរអត្រា មានឥទ្ធិពលតែលើចំណាយថ្មីប៉ុណ្ណោះ។ ចំណាយចាស់រក្សាអត្រាដែលបានរក្សាទុក។',
  'Categories': 'ប្រភេទ', 'Personal categories': 'ប្រភេទផ្ទាល់ខ្លួន', 'House categories': 'ប្រភេទផ្ទះ', 'Business categories': 'ប្រភេទអាជីវកម្ម',
  'Data': 'ទិន្នន័យ', 'Excel, CSV': 'Excel, CSV', 'Export to Excel': 'នាំចេញជា Excel', 'Export': 'នាំចេញ',
  'Export now and then to keep your own backup.': 'នាំចេញម្តងម្កាល ដើម្បីរក្សាទុកច្បាប់ចម្លងផ្ទាល់ខ្លួន។',
  'This device': 'ឧបករណ៍នេះ', 'Renewal reminders': 'ការរំលឹកពីការបន្ត', 'Turn on': 'បើក', 'On': 'បើក',
  'Blocked in browser settings': 'ត្រូវបានបិទក្នុងការកំណត់កម្មវិធីរុករក', 'Not supported here': 'មិនគាំទ្រនៅទីនេះ',
  'Install app': 'ដំឡើងកម្មវិធី', 'Install': 'ដំឡើង', 'Installed': 'បានដំឡើង',
  'Browser menu → Install app': 'ម៉ឺនុយកម្មវិធីរុករក → ដំឡើងកម្មវិធី', 'Safari: Share → Add to Home Screen': 'Safari៖ ចែករំលែក → បន្ថែមទៅអេក្រង់ដើម',
  'Account': 'គណនី', 'Signed in as': 'បានចូលជា', 'Sign out': 'ចាកចេញ',

  // Categories screen
  'Add category': 'បន្ថែមប្រភេទ', 'Edit category': 'កែប្រភេទ', 'Colour': 'ពណ៌', 'Icon': 'រូបតំណាង', 'Cancel': 'បោះបង់',
  'Hide': 'លាក់', 'Hide category': 'លាក់ប្រភេទ', 'Show category': 'បង្ហាញប្រភេទ', 'Hidden. Click to show': 'បានលាក់។ ចុចដើម្បីបង្ហាញ',
  'money in': 'ប្រាក់ចូល', 'hidden': 'បានលាក់', 'Delete this category': 'លុបប្រភេទនេះ', 'Delete category': 'លុបប្រភេទ', 'Keep it': 'រក្សាទុក',
  'Move them to': 'ផ្លាស់ពួកវាទៅ', 'No expenses use this category.': 'គ្មានចំណាយណាប្រើប្រភេទនេះទេ។',
  'e.g. Water storage': 'ឧ. ស្តុកទឹក', 'That name already exists.': 'ឈ្មោះនេះមានរួចហើយ។',
  'Tap a category to change its name, colour or icon, or to delete it. Hidden categories disappear from the Add screen but keep their past expenses.':
    'ចុចលើប្រភេទ ដើម្បីប្តូរឈ្មោះ ពណ៌ ឬរូបតំណាង ឬដើម្បីលុប។ ប្រភេទដែលបានលាក់ នឹងមិនបង្ហាញក្នុងអេក្រង់បន្ថែមទេ ប៉ុន្តែនៅរក្សាចំណាយពីមុន។',
  'This one records money coming back, so it can be renamed but not deleted.': 'ប្រភេទនេះកត់ត្រាប្រាក់ដែលទទួលវិញ ដូច្នេះអាចប្តូរឈ្មោះបាន ប៉ុន្តែមិនអាចលុបបានទេ។',
  'Add another category first, then you can delete this one.': 'សូមបន្ថែមប្រភេទផ្សេងទៀតជាមុនសិន ទើបអាចលុបប្រភេទនេះបាន។',

  // Default category names
  'Food': 'អាហារ', 'Coffee': 'កាហ្វេ', 'Transport': 'ការធ្វើដំណើរ', 'Bills': 'វិក្កយបត្រ', 'Shopping': 'ទិញឥវ៉ាន់',
  'Family': 'គ្រួសារ', 'Health': 'សុខភាព', 'Other': 'ផ្សេងៗ',
  'Build & renovation': 'សាងសង់ និងកែលម្អ', 'Repairs & maintenance': 'ជួសជុល និងថែទាំ', 'Utilities': 'ទឹក ភ្លើង',
  'Daily supplies': 'សម្ភារៈប្រចាំថ្ងៃ', 'Caretaker / help': 'អ្នកមើលថែ / ជំនួយការ', 'Plants': 'ដំណាំ', 'Livestock': 'សត្វចិញ្ចឹម',
  'Water storage': 'ស្តុកទឹក', 'Profit share': 'ចំណែកប្រាក់ចំណេញ', 'Capital': 'ដើមទុន', 'Production funding': 'ថវិកាផលិតកម្ម',
  'Other costs': 'ចំណាយផ្សេងៗ',

  // Login
  'Welcome back': 'សូមស្វាគមន៍ការត្រឡប់មកវិញ', 'Sign in to see your expenses.': 'ចូលគណនី ដើម្បីមើលចំណាយរបស់អ្នក។',
  'Create your account': 'បង្កើតគណនីរបស់អ្នក', 'Do this once. Then sign in with it on your phone and office PC.': 'ធ្វើតែម្តងប៉ុណ្ណោះ។ បន្ទាប់មកប្រើវាចូលលើទូរស័ព្ទ និងកុំព្យូទ័រការិយាល័យ។',
  'Email': 'អ៊ីមែល', 'Password': 'ពាក្យសម្ងាត់', 'Sign in': 'ចូល', 'Create account': 'បង្កើតគណនី',
  'First time? Create account': 'ជាលើកដំបូង? បង្កើតគណនី', 'I already have an account': 'ខ្ញុំមានគណនីរួចហើយ', 'Forgot password?': 'ភ្លេចពាក្យសម្ងាត់?',
  'Type your email first, then tap "Forgot password?".': 'សូមវាយអ៊ីមែលជាមុនសិន រួចចុច "ភ្លេចពាក្យសម្ងាត់?"។',
  'Password reset email sent. Check your inbox.': 'បានផ្ញើអ៊ីមែលកំណត់ពាក្យសម្ងាត់ឡើងវិញ។ សូមពិនិត្យប្រអប់សំបុត្រ។',
  'That email doesn’t look right.': 'អ៊ីមែលនេះហាក់ដូចជាមិនត្រឹមត្រូវ។', 'Type your password.': 'សូមវាយពាក្យសម្ងាត់។',
  'Use at least 6 characters for the password.': 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួ។',
  'This email already has an account. Tap "I already have an account".': 'អ៊ីមែលនេះមានគណនីរួចហើយ។ ចុច "ខ្ញុំមានគណនីរួចហើយ"។',
  'Wrong email or password.': 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។', 'No account with this email yet.': 'មិនទាន់មានគណនីសម្រាប់អ៊ីមែលនេះ។',
  'Too many tries. Wait a minute and try again.': 'ព្យាយាមច្រើនដងពេក។ សូមរង់ចាំមួយនាទី រួចព្យាយាមម្តងទៀត។',
  'Can’t reach Firebase. Check the internet connection.': 'មិនអាចភ្ជាប់ Firebase បាន។ សូមពិនិត្យអ៊ីនធឺណិត។',

  // Toasts
  'Saved': 'បានរក្សាទុក', 'Updated': 'បានកែប្រែ', 'Expense saved': 'បានរក្សាទុកចំណាយ', 'Profit share saved': 'បានរក្សាទុកចំណែកប្រាក់ចំណេញ',
  'Expense deleted': 'បានលុបចំណាយ', 'Category added': 'បានបន្ថែមប្រភេទ', 'Category updated': 'បានកែប្រភេទ', 'Category deleted': 'បានលុបប្រភេទ',
  'Renamed': 'បានប្តូរឈ្មោះ', 'Subscription saved': 'បានរក្សាទុកការជាវ', 'Subscription updated': 'បានកែការជាវ', 'Subscription deleted': 'បានលុបការជាវ',
  'Keep at least one category visible': 'សូមទុកយ៉ាងហោចណាស់ប្រភេទមួយឲ្យបង្ហាញ'
};

const RANGE = (r) => r === 'all time' ? 'គ្រប់ពេល' : r === 'this month' ? 'ខែនេះ' : r.replace(/^in (\d{4})$/, 'ក្នុងឆ្នាំ $1');
const COUNT_WORDS = [[/\bexpenses?\b/g, 'ចំណាយ'], [/\bsubscriptions?\b/g, 'ការជាវ'], [/\bitems?\b/g, 'ធាតុ'], [/\bentries\b|\bentry\b/g, 'ធាតុ'], [/\brows?\b/g, 'ជួរ'], [/ and /g, ' និង ']];
const words = (s) => COUNT_WORDS.reduce((t, [re, k]) => t.replace(re, k), s);
const ISSUES = { 'date not understood': 'មិនយល់កាលបរិច្ឆេទ', 'date is in the future': 'កាលបរិច្ឆេទនៅអនាគត', 'amount missing or not a number': 'គ្មានចំនួនទឹកប្រាក់ ឬមិនមែនជាលេខ', 'currency must be USD or KHR': 'រូបិយប័ណ្ណត្រូវតែ USD ឬ KHR' };

// ---------- Phrases with numbers or names in them ----------
const PATTERNS = [
  [/^Show conversation · (\d+) messages?$/, (m) => `បង្ហាញការជជែក · ${m[1]} សារ`],
  [/^(\$[\d,.]+)\/month for (\d+) months?$/, (m) => `${m[1]}/ខែ រយៈពេល ${m[2]} ខែ`],
  [/^of (\$[\d,.]+)$/, (m) => `នៃ ${m[1]}`],
  [/^(\$[\d,.]+) to go$/, (m) => `នៅខ្វះ ${m[1]}`],
  [/^Ask (Claude|Gemini) anything about your money\. Answers come from your Mac mini, usually within a minute\.$/, (m) => `សួរ ${m[1]} អ្វីក៏បានអំពីលុយរបស់អ្នក។ ចម្លើយមកពី Mac mini របស់អ្នក ជាធម្មតាក្នុងរយៈពេលមួយនាទី។`],
  // specific lines first, so the general "... over" / "Got back ..." rules below don't catch them half-way
  [/^(\d+)% of (.+) budget · (.+) (left|over)( · business not counted)?$/, (m) => `${m[1]}% នៃថវិកា ${m[2]} · ${m[4] === 'left' ? 'នៅសល់' : 'លើស'} ${m[3]}${m[5] ? ' · មិនរាប់អាជីវកម្ម' : ''}`],
  [/^Got back (.+) this month$/, (m) => `ទទួលមកវិញ ${m[1]} ខែនេះ`],
  [/^(\d+) more categories$/, (m) => `ប្រភេទ ${m[1]} ទៀត`],
  [/^Manage or cancel in (App Store|Play Store) ↗$/, (m) => `គ្រប់គ្រង ឬបោះបង់នៅ ${m[1]} ↗`],
  [/^If every month is like your best \((\$[\d,]+)\)$/, (m) => `បើរៀងរាល់ខែដូចខែល្អបំផុត (${m[1]})`],
  [/^If every month is like your lowest \((\$[\d,]+)\)$/, (m) => `បើរៀងរាល់ខែដូចខែទាបបំផុត (${m[1]})`],
  [/^Early estimate$/, () => 'ការប៉ាន់ស្មានដំបូង'],
  [/^: based on only (.+) of profit share\. It gets more reliable each month\. More profit share brings it closer; more of your money put in pushes it further\.$/, (m) => `៖ ផ្អែកលើប្រាក់ចំណេញតែ ${tr(m[1])} ប៉ុណ្ណោះ។ វានឹងកាន់តែត្រឹមត្រូវរៀងរាល់ខែ។`],
  [/^From business cash \((\$[\d,.]+) available\)\.$/, (m) => `ពីសាច់ប្រាក់អាជីវកម្ម (មាន ${m[1]})។`],
  [/^Today · (\d+)% back$/, (m) => `ថ្ងៃនេះ · បានមកវិញ ${m[1]}%`],
  [/^Based on the last (.+)\. More profit share brings this closer; more money put in pushes it further\.$/, (m) => `ផ្អែកលើ ${tr(m[1])} ចុងក្រោយ។ ប្រាក់ចំណេញច្រើនធ្វើឱ្យឆាប់ ការដាក់លុយបន្ថែមធ្វើឱ្យយូរ។`],
  [/^(\d+) years?$/, (m) => `${m[1]} ឆ្នាំ`],
  [/^(\d+) years? (\d+) months?$/, (m) => `${m[1]} ឆ្នាំ ${m[2]} ខែ`],
  [/^Business: (\$[\d,.]+) got back · (\$[\d,.]+) put back( · (\$[\d,.]+) kept)?$/, (m) => `អាជីវកម្ម៖ ទទួលមកវិញ ${m[1]} · ដាក់ចូលវិញ ${m[2]}${m[4] ? ` · រក្សាទុក ${m[4]}` : ''}`],
  [/^Extra business money put in \((\$[\d,.]+)\) is not counted here\.$/, (m) => `ប្រាក់ដាក់ចូលអាជីវកម្មបន្ថែម (${m[1]}) មិនរាប់នៅទីនេះទេ។`],
  [/^Spent: Personal (\$[\d,.]+)( · House (\$[\d,.]+))?$/, (m) => `បានចាយ៖ ផ្ទាល់ខ្លួន ${m[1]}${m[3] ? ` · ផ្ទះ ${m[3]}` : ''}`],
  [/^Due (.+) · late · usually (.+)$/, (m) => `ត្រូវបង់ ${tr(m[1])} · យឺត · ធម្មតា ${m[2]}`],
  [/^Due today · usually (.+)$/, (m) => `ត្រូវបង់ថ្ងៃនេះ · ធម្មតា ${m[1]}`],
  [/^Due (.+) · usually (.+)$/, (m) => `ត្រូវបង់ ${tr(m[1])} · ធម្មតា ${m[2]}`],
  [/^Counts for$/, () => 'រាប់សម្រាប់'],
  [/^Use (.+)$/, (m) => `ប្រើ ${tr(m[1])}`],
  [/^Now: (.+)$/, (m) => `ឥឡូវ៖ ${tr(m[1])}`],
  [/^Your payday\. (.*)$/, (m) => `ថ្ងៃបើកប្រាក់ខែ។ ${tr(m[1])}`],
  [/^Next payment (.+)$/, (m) => `បង់បន្ទាប់ ${tr(m[1])}`],
  [/^Due (.+) · about$/, (m) => `ត្រូវបង់ ${tr(m[1])} · ប្រហែល`],
  [/^(\$[\d,]+) left · (\d+) payments? to go$/, (m) => `នៅសល់ ${m[1]} · ${m[2]} ដងទៀត`],
  [/^(\$[\d,.]+) paid · (\$[\d,.]+) still to come$/, (m) => `បានបង់ ${m[1]} · នៅត្រូវបង់ ${m[2]}`],
  [/^(\$[\d,.]+) paid$/, (m) => `បានបង់ ${m[1]}`],
  [/^Everyday spending (\$[\d,.]+)$/, (m) => `ចំណាយប្រចាំថ្ងៃ ${m[1]}`],
  [/^Business money put in \((\$[\d,.]+)\) is not counted here\.$/, (m) => `ប្រាក់ដាក់ចូលអាជីវកម្ម (${m[1]}) មិនរាប់នៅទីនេះទេ។`],
  [/^(Salary|Bonus|Business|Other) (\$[\d,.]+)$/, (m) => `${tr(m[1])} ${m[2]}`],
  [/^(Subscription|Rent|Loan|Bill) (\$[\d,.]+)$/, (m) => `${tr(m[1])} ${m[2]}`],
  [/^Renews (.+)$/, (m) => `បន្តនៅ ${tr(m[1])}`],
  [/^(\$[\d,]+) over$/, (m) => `លើស ${m[1]}`],
  [/^(\$[\d,]+) left$/, (m) => `នៅសល់ ${m[1]}`],
  [/^of (\$[\d,]+)$/, (m) => `ក្នុងចំណោម ${m[1]}`],
  [/^Transactions · (.+)$/, (m) => `ប្រតិបត្តិការ · ${tr(m[1])}`],
  [/^No entries (.+)\.$/, (m) => `គ្មានកំណត់ត្រា ${tr(m[1])}។`],
  [/^Show (\d+) more$/, (m) => `បង្ហាញ ${m[1]} ទៀត`],
  [/^(.+) back of (.+) put in$/, (m) => `ទទួលមកវិញ ${m[1]} ក្នុងចំណោម ${m[2]} ដែលបានដាក់ចូល`],
  [/^· (.+) to go$/, (m) => `· នៅសល់ ${m[1]}`],
  [/^Put in (\$.+)$/, (m) => `ដាក់ចូល ${m[1]}`],
  [/^Got back (\$.+)$/, (m) => `ទទួលមកវិញ ${m[1]}`],
  [/^Move (.+) \(drag, or use the arrow keys\)$/, (m) => `ផ្លាស់ទី ${tr(m[1])} (អូស ឬប្រើគ្រាប់ចុចព្រួញ)`],
  [/^All categories \((\d+)\)$/, (m) => `ប្រភេទទាំងអស់ (${m[1]})`],
  [/^(.+) by sub category$/, (m) => `${tr(m[1])} តាមប្រភេទរង`],
  [/^\+ (New|Add sub category)$/, (m) => `+ ${m[1] === 'New' ? 'ថ្មី' : 'បន្ថែមប្រភេទរង'}`],
  [/^(.+) has no income categories yet\.$/, (m) => `${tr(m[1])} មិនទាន់មានប្រភេទចំណូលនៅឡើយទេ។`],
  [/^No income categories in (.+)$/, (m) => `គ្មានប្រភេទចំណូលក្នុង${tr(m[1])}`],
  [/^Money in · (.+)$/, (m) => `ប្រាក់ចូល · ${tr(m[1])}`],
  [/^Same as (this time last month|last month)$/, (m) => m[1] === 'last month' ? 'ដូចខែមុន' : 'ដូចពេលនេះខែមុន'],
  [/^(\d+%) (more|less) than (this time last month|last month)$/, (m) => `${m[2] === 'more' ? 'ច្រើនជាង' : 'តិចជាង'}${m[3] === 'last month' ? 'ខែមុន' : 'ពេលនេះខែមុន'} ${m[1]}`],
  [/^(more|less) than (this time last month|last month)$/, (m) => `${m[1] === 'more' ? 'ច្រើនជាង' : 'តិចជាង'}${m[2] === 'last month' ? 'ខែមុន' : 'ពេលនេះខែមុន'}`],
  [/^On pace for$/, () => 'តាមល្បឿននេះ នឹងដល់'],
  [/^by month end( · over budget)?$/, (m) => `នៅចុងខែ${m[1] ? ' · លើសថវិកា' : ''}`],
  [/^(.+) left$/, (m) => `នៅសល់ ${m[1]}`],
  [/^(.+) over$/, (m) => `លើស ${m[1]}`],
  [/^(\d+)% of (.+) budget( \(business not counted\))?$/, (m) => `${m[1]}% នៃថវិកា ${m[2]}${m[3] ? ' (មិនរាប់អាជីវកម្ម)' : ''}`],
  [/^(\d+) (expense|expenses) this month$/, (m) => `ចំណាយ ${m[1]} ដងខែនេះ`],
  [/^(\d+) (entry|entries)$/, (m) => `${m[1]} ធាតុ`],
  [/^(\d+) (expense|expenses)$/, (m) => `ចំណាយ ${m[1]}`],
  [/^(\d+) (row|rows) found$/, (m) => `រកឃើញ ${m[1]} ជួរ`],
  [/^(\d+) (row|rows) ready$/, (m) => `${m[1]} ជួររួចរាល់`],
  [/^(\d+) · Check before import$/, (m) => `${m[1]} · ពិនិត្យមុននាំចូល`],
  [/^Import (\d+) (expense|expenses)$/, (m) => `នាំចូលចំណាយ ${m[1]}`],
  [/^Importing (\d+) of (\d+)…$/, (m) => `កំពុងនាំចូល ${m[1]} ក្នុងចំណោម ${m[2]}…`],
  [/^(\d+) (row has|rows have) a category I don't know \((.+)\)\.$/, (m) => `${m[1]} ជួរ មានប្រភេទដែលខ្ញុំមិនស្គាល់ (${m[3]})។`],
  [/^(\d+) (row|rows) will be skipped:$/, (m) => `${m[1]} ជួរ នឹងត្រូវរំលង៖`],
  [/^Row (\d+): (.+)$/, (m) => `ជួរ ${m[1]}៖ ${m[2].split(', ').map((x) => ISSUES[x] || x).join(', ')}`],
  [/^…and (\d+) more$/, (m) => `…និង ${m[1]} ទៀត`],
  [/^(.+) → (.+)$/, (m) => `${tr(m[1])} → ${tr(m[2])}`],
  [/^Added (.+)$/, (m) => `បានបន្ថែម ${tr(m[1])}`],
  [/^today (\d\d:\d\d)$/, (m) => `ថ្ងៃនេះ ${m[1]}`],
  [/^yesterday (\d\d:\d\d)$/, (m) => `ម្សិលមិញ ${m[1]}`],
  [/^(.+) renews (in (\d+) days|today|tomorrow)$/, (m) => `${m[1]} បន្ត${m[3] ? `ក្នុង ${m[3]} ថ្ងៃទៀត` : m[2] === 'today' ? 'ថ្ងៃនេះ' : 'ថ្ងៃស្អែក'}`],
  [/^(.+) renews tomorrow$/, (m) => `${m[1]} បន្តថ្ងៃស្អែក`],
  [/^in (\d+) days$/, (m) => `${m[1]} ថ្ងៃទៀត`],
  [/^renews (.+)$/, (m) => `បន្ត ${tr(m[1])}`],
  [/^(.+)\/mo$/, (m) => `${m[1]}/ខែ`],
  [/^(.+) a year$/, (m) => `${m[1]} ក្នុងមួយឆ្នាំ`],
  [/^Since (.+)$/, (m) => `ចាប់ពី ${m[1]}`],
  [/^this month (.+)$/, (m) => `ខែនេះ ${m[1]}`],
  [/^All time (.+)$/, (m) => `គ្រប់ពេល ${m[1]}`],
  [/^Got back (.+) this month$/, (m) => `ទទួលវិញ ${m[1]} ខែនេះ`],
  [/^(Personal|House|Business) (\$.+)$/, (m) => `${KM[m[1]]} ${m[2]}`],
  [/^My money in the business, (.+)$/, (m) => `ប្រាក់របស់ខ្ញុំក្នុងអាជីវកម្ម ${RANGE(m[1])}`],
  [/^Spent on the house, (.+)$/, (m) => `ចំណាយលើផ្ទះ ${RANGE(m[1])}`],
  [/^in (\d{4})$/, (m) => `ក្នុងឆ្នាំ ${m[1]}`],
  [/^more than you put in, (.+)\.$/, (m) => `ច្រើនជាងប្រាក់ដែលបានដាក់ចូល ${RANGE(m[1])}។`],
  [/^of your money is still in the business, (.+)\.$/, (m) => `នៃប្រាក់របស់អ្នក នៅក្នុងអាជីវកម្មនៅឡើយ ${RANGE(m[1])}។`],
  [/^Others \((\d+)\)$/, (m) => `ផ្សេងៗទៀត (${m[1]})`],
  [/^(.+) \((House|Business)\)$/, (m) => `${tr(m[1])} (${KM[m[2]]})`],
  [/^Edit (.+)$/, (m) => `កែ ${tr(m[1])}`],
  [/^New (Personal|House|Business) category$/, (m) => `ប្រភេទ${KM[m[1]]}ថ្មី`],
  [/^(.+) (uses|use) this category\.$/, (m) => `${words(m[1])} កំពុងប្រើប្រភេទនេះ។`],
  [/^paid (.+)$/, (m) => `បានបង់ ${m[1]}`],
  [/^saved to Firebase at (.+)$/, (m) => `បានរក្សាទុកនៅ Firebase ម៉ោង ${m[1]}`],
  [/^Firebase refused the save \((.+)\)\.$/, (m) => `Firebase មិនព្រមរក្សាទុក (${m[1]})។`],
  [/^(\d+) (subscription renewal|subscription renewals) added to expenses$/, (m) => `បានបន្ថែមការបន្តការជាវ ${m[1]} ទៅក្នុងចំណាយ`],
  [/^(\d+) (expense|expenses) imported$/, (m) => `បាននាំចូលចំណាយ ${m[1]}`],
  [/^Exported (\d+) (expense|expenses)$/, (m) => `បាននាំចេញចំណាយ ${m[1]}`],
  [/^Category deleted · (.+) moved to (.+)$/, (m) => `បានលុបប្រភេទ · បានផ្លាស់ ${words(m[1])} ទៅ ${tr(m[2])}`],
  [/^Not saved: (.+)$/, (m) => `មិនបានរក្សាទុក៖ ${m[1]}`],
  [/^Not deleted: (.+)$/, (m) => `មិនបានលុប៖ ${m[1]}`],
  [/^Export failed: (.+)$/, (m) => `នាំចេញមិនបាន៖ ${m[1]}`],
  [/^Use a number between (.+) and (.+)$/, (m) => `សូមប្រើលេខចន្លោះ ${m[1]} និង ${m[2]}`],
  [/^Import stopped: (.+)\. Check the internet connection and try again\.$/, (m) => `ការនាំចូលបានឈប់៖ ${m[1]}។ សូមពិនិត្យអ៊ីនធឺណិត ហើយព្យាយាមម្តងទៀត។`],
  [/^Delete "(.+)" \((.+)\)\? This can't be undone\.$/, (m) => `លុប "${tr(m[1])}" (${m[2]})? មិនអាចត្រឡប់វិញបានទេ។`],
  [/^Delete "(.+)"\? Past renewals stay in your expenses\. To keep it listed, set it to Cancelled instead\.$/, (m) => `លុប "${m[1]}"? ការបន្តពីមុននៅតែមានក្នុងចំណាយរបស់អ្នក។ បើចង់រក្សាវាក្នុងបញ្ជី សូមកំណត់វាជា "បានបោះបង់" ជំនួសវិញ។`],
  [/^(.+) renews tomorrow$/, (m) => `${m[1]} នឹងបន្តថ្ងៃស្អែក`],
  [/^Something went wrong: (.+)$/, (m) => `មានបញ្ហា៖ ${m[1]}`],
  [/^Could not read this file: (.+)$/, (m) => `មិនអាចអានឯកសារនេះបាន៖ ${m[1]}`]
];

function core(t) {
  if (KM[t] !== undefined) return KM[t];
  for (const [re, fn] of PATTERNS) { const m = t.match(re); if (m) return fn(m); }
  return null;
}

// Translate one piece of text (keeps surrounding spaces)
export function tr(s) {
  if (getLang() !== 'km' || !s) return s;
  const t = String(s).trim();
  if (!t) return s;
  const pre = s.match(/^\s*/)[0], post = s.match(/\s*$/)[0];
  let out = core(t);
  if (out === null && t.includes('·')) {
    // Translate each part of "A · B · C"
    out = t.split(/(\s*·\s*)/).map((part) => (/^\s*·\s*$/.test(part) || !part.trim()) ? part : (core(part.trim()) ?? part)).join('');
  }
  return pre + (out ?? t) + post;
}

// Translate everything inside an element
export function translateDOM(root) {
  if (getLang() !== 'km' || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && /^(SCRIPT|STYLE|INPUT|TEXTAREA)$/.test(n.parentElement.tagName)) || n.parentElement.closest('[data-notr]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((n) => { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach((el) => {
    ['placeholder', 'aria-label', 'title'].forEach((a) => { const v = el.getAttribute(a); if (v) { const t2 = tr(v); if (t2 !== v) el.setAttribute(a, t2); } });
  });
}
