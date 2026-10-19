/**
 * SurveyPulse Guided Interactive Tutorial Step Definitions
 */
export const TUTORIAL_STEPS = [
  {
    id: 'dashboard',
    tab: 'dashboard',
    badgeEn: 'Operations & Revenue',
    badgeHi: 'दैनिक प्रगति एवं वित्त',
    titleEn: 'Home & Financial Overview',
    titleHi: 'होम एवं वित्तीय सारांश',
    descEn:
      'Monitor daily inspection progress, visits today, total revenue, surveyor payouts, and pending fee collections in real time.',
    descHi:
      'दैनिक निरीक्षण प्रगति, सक्रिय फील्ड विजिट्स, कुल आमदनी, सर्वेक्षक खर्च और लंबित भुगतान वास्तविक समय (Real-time) में देखें।',
    accentColor: '#6366F1',
    targetSelector: '#bottom-tab-dashboard',
  },
  {
    id: 'consignments',
    tab: 'consignments',
    badgeEn: 'Status & Quick Complete',
    badgeHi: 'जॉब्स एवं त्वरित कार्य',
    titleEn: 'Consignments & Inspection Jobs',
    titleHi: 'कंसाइनमेंट एवं सर्वे कार्य (Jobs)',
    descEn:
      'Create survey jobs with reference numbers and agreed client fees, update status through stages, and use the quick-complete action button on any job card to finish in one tap.',
    descHi:
      'रेफरेंस नंबर और तय फीस के साथ नए सर्वे दर्ज करें, स्थिति (Status) अपडेट करें, और एक क्लिक में कार्य पूरा करने के लिए चेक बटन दबाएं।',
    accentColor: '#3B82F6',
    targetSelector: '#bottom-tab-consignments',
  },
  {
    id: 'surveyors',
    tab: 'surveyors',
    badgeEn: 'Phonebook & Rate Cards',
    badgeHi: 'टीम एवं विज़िट असाइनमेंट',
    titleEn: 'Field Surveyors & Contacts',
    titleHi: 'फील्ड सर्वेक्षक एवं संपर्क',
    descEn:
      'Add surveyors using our native Contacts Picker directly from your phonebook, schedule field inspection visits, and track per-visit fees and payouts.',
    descHi:
      'अपने फोन के कॉन्टैक्ट्स से सीधे सर्वेक्षक जोड़ें, फील्ड विजिट्स असाइन करें, और प्रति-विजिट चार्ज व एडवांस भुगतान ट्रैक करें।',
    accentColor: '#8B5CF6',
    targetSelector: '#bottom-tab-surveyors',
  },
  {
    id: 'headSurveyors',
    tab: 'headSurveyors',
    badgeEn: 'Profiles & Billing',
    badgeHi: 'बीमा व कॉर्पोरेट क्लाइंट्स',
    titleEn: 'Client Companies',
    titleHi: 'क्लाइंट कंपनियां',
    descEn:
      'Manage insurance companies and corporate clients, maintain separate company profiles and contact persons, and track total billing and payment collections.',
    descHi:
      'बीमा कंपनियों और कॉर्पोरेट क्लाइंट्स का प्रबंधन करें, कंपनी प्रोफाइल व संपर्क व्यक्ति अलग रखें, और बिलिंग व पेमेंट ट्रैक करें।',
    accentColor: '#06B6D4',
    targetSelector: '#bottom-tab-headSurveyors',
  },
  {
    id: 'more',
    tab: 'more',
    badgeEn: 'Security & Google Drive',
    badgeHi: 'डेटा सुरक्षा एवं सेटिंग्स',
    titleEn: 'Settings & Cloud Backup',
    titleHi: 'सेटिंग्स एवं गूगल ड्राइव बैकअप',
    descEn:
      'Toggle English/Hindi, secure the app with PIN/biometrics, and perform 1-click cloud backups to your private Google Drive.',
    descHi:
      'भाषा (अंग्रेज़ी/हिन्दी) बदलें, पिन व बायोमेट्रिक्स से ऐप सुरक्षित रखें, और अपने निजी गूगल ड्राइव में १-क्लिक सुरक्षित बैकअप लें।',
    accentColor: '#10B981',
    targetSelector: '#bottom-tab-more',
  },
];
