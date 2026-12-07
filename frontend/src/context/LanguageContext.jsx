import React, { createContext, useContext, useState } from 'react';

const TRANSLATIONS = {
  English: {
    'nav.overview': 'Overview',
    'nav.medicines': 'Medicines',
    'nav.dispensing': 'Dispensing',
    'nav.reorders': 'Supplier Reorders',
    'nav.patientsWards': 'Patients & Wards',
    'nav.clinicalAnalytics': 'Clinical Analytics',
    'nav.stockAudit': 'Stock & Audit',
    'nav.settings': 'Settings',
    'nav.userManagement': 'User Management',

    'page.overview.title': 'Overview',
    'page.overview.sub': 'Clinical pharmacy telemetry & live FEFO surveillance',
    'page.medicines.title': 'Medicines Formulary',
    'page.medicines.sub': 'Hospital drug catalog, schedule classifications & OpenFDA',
    'page.medicineDetail.title': 'Medicine Profile',
    'page.medicineDetail.sub': 'Medicines › FEFO batches & audit trail',
    'page.orders.title': 'Clinical Dispensing',
    'page.orders.sub': 'OPD prescriptions, hospital ward issues & FEFO tracking',
    'page.sales.title': 'Clinical Analytics',
    'page.sales.sub': 'Dispensing value, ward consumption & hourly demand',
    'page.customers.title': 'Patients & Wards',
    'page.customers.sub': 'OPD UHID registry & inpatient hospital ward accounts',
    'page.payments.title': 'Billing Ledger',
    'page.payments.sub': 'OPD cash/UPI, ward billing & CGHS TPA settlements',
    'page.stock.title': 'Stock & Audit',
    'page.stock.sub': 'Immutable FEFO & Schedule H1 dispensing logs',
    'page.alerts.title': 'Alert Center',
    'page.alerts.sub': 'Critical expiry & low-stock clinical surveillance',
    'page.reorders.title': 'Supplier Reorders',
    'page.reorders.sub': 'Automated hospital purchase orders & restock pipeline',
    'page.settings.title': 'Settings',
    'page.settings.sub': 'Hospital pharmacy localization, thresholds & SMTP alerts',
    'page.profile.title': 'My Profile',
    'page.profile.sub': 'Manage your pharmacist credentials and account preferences',
    'page.users.title': 'User Management',
    'page.users.sub': 'Admin › Staff & role access control',

    'kpi.monthlyDispensing': 'Monthly Dispensing Value',
    'kpi.activePatientsWards': 'Active Patients & Wards',
    'kpi.prescriptionsReorders': 'Prescriptions & Reorders',
    'kpi.sinceLastMonth': 'Since last month',
    'chart.dispensingTrend': 'Hospital Dispensing Volume',
    'chart.topDispensed': 'Top Dispensed Medicines',
    'table.latestDispensing': 'Latest Prescriptions & Ward Issues',
    'settings.heading': 'Hospital Pharmacy Settings',
    'settings.languageLabel': 'Interface Language',
    'settings.languageDesc': 'Switch the MediTrack clinical workspace between English, Hindi, and Marathi',
  },
  Hindi: {
    'nav.overview': 'अवलोकन',
    'nav.medicines': 'दवाइयाँ (फॉर्म्युलरी)',
    'nav.dispensing': 'दवा वितरण',
    'nav.reorders': 'आपूर्तिकर्ता पुनः आदेश',
    'nav.patientsWards': 'मरीज और वार्ड',
    'nav.clinicalAnalytics': 'क्लिनिकल विश्लेषण',
    'nav.stockAudit': 'स्टॉक और ऑडिट',
    'nav.settings': 'सेटिंग्स',
    'nav.userManagement': 'उपयोगकर्ता प्रबंधन',

    'page.overview.title': 'अस्पताल फ़ार्मेसी अवलोकन',
    'page.overview.sub': 'क्लिनिकल फ़ार्मेसी टेलीमेट्री और लाइव FEFO निगरानी',
    'page.medicines.title': 'दवा फॉर्म्युलरी',
    'page.medicines.sub': 'अस्पताल दवा सूची, शेड्यूल वर्गीकरण और OpenFDA',
    'page.medicineDetail.title': 'दवा विवरण',
    'page.medicineDetail.sub': 'दवाइयाँ › FEFO बैच और ऑडिट ट्रेल',
    'page.orders.title': 'क्लिनिकल दवा वितरण',
    'page.orders.sub': 'ओपीडी पर्चे, अस्पताल वार्ड इश्यू और FEFO ट्रैकिंग',
    'page.sales.title': 'क्लिनिकल विश्लेषण',
    'page.sales.sub': 'दवा वितरण मूल्य, वार्ड खपत और समय-वार मांग',
    'page.customers.title': 'मरीज और अस्पताल वार्ड',
    'page.customers.sub': 'ओपीडी UHID रजिस्ट्री और वार्ड खाते',
    'page.payments.title': 'बिलिंग लेजर',
    'page.payments.sub': 'ओपीडी नकद/यूपीआई, वार्ड बिलिंग और सीजीएचएस निपटान',
    'page.stock.title': 'स्टॉक और ऑडिट',
    'page.stock.sub': 'FEFO और शेड्यूल H1 वितरण ऑडिट लॉग',
    'page.alerts.title': 'अलर्ट केंद्र',
    'page.alerts.sub': 'गंभीर समाप्ति और कम स्टॉक क्लिनिकल निगरानी',
    'page.reorders.title': 'आपूर्तिकर्ता पुनः आदेश',
    'page.reorders.sub': 'स्वचालित खरीद आदेश और रीस्टॉक पाइपलाइन',
    'page.settings.title': 'सेटिंग्स',
    'page.settings.sub': 'भाषा, अलर्ट सीमा और SMTP ईमेल प्राथमिकताएँ',
    'page.profile.title': 'मेरी प्रोफ़ाइल',
    'page.profile.sub': 'अपनी जानकारी और खाता सेटिंग्स प्रबंधित करें',
    'page.users.title': 'उपयोगकर्ता प्रबंधन',
    'page.users.sub': 'प्रशासन › स्टाफ और भूमिका नियंत्रण',

    'kpi.monthlyDispensing': 'मासिक वितरण मूल्य',
    'kpi.activePatientsWards': 'सक्रिय मरीज और वार्ड',
    'kpi.prescriptionsReorders': 'पर्चे और पुनः आदेश',
    'kpi.sinceLastMonth': 'पिछले महीने से',
    'chart.dispensingTrend': 'अस्पताल वितरण मात्रा',
    'chart.topDispensed': 'शीर्ष वितरित दवाइयाँ',
    'table.latestDispensing': 'नवीनतम पर्चे व वार्ड वितरण',
    'settings.heading': 'अस्पताल फ़ार्मेसी सेटिंग्स',
    'settings.languageLabel': 'इंटरफ़ेस भाषा',
    'settings.languageDesc': 'MediTrack इंटरफ़ेस को अंग्रेज़ी, हिन्दी और मराठी के बीच बदलें',
  },
  Marathi: {
    'nav.overview': 'आढावा',
    'nav.medicines': 'औषधे (फॉर्म्युलरी)',
    'nav.dispensing': 'औषध वितरण',
    'nav.reorders': 'पुरवठादार पुनर्ऑर्डर',
    'nav.patientsWards': 'रुग्ण व वॉर्ड',
    'nav.clinicalAnalytics': 'क्लिनिकल विश्लेषण',
    'nav.stockAudit': 'साठा व ऑडिट',
    'nav.settings': 'सेटिंग्ज',
    'nav.userManagement': 'वापरकर्ता व्यवस्थापन',

    'page.overview.title': 'रुग्णालय फार्मसी आढावा',
    'page.overview.sub': 'क्लिनिकल फार्मसी टेलिमेट्री आणि थेट FEFO निरीक्षण',
    'page.medicines.title': 'औषध फॉर्म्युलरी',
    'page.medicines.sub': 'रुग्णालय औषध सूची, शेड्यूल वर्गीकरण आणि OpenFDA',
    'page.medicineDetail.title': 'औषध तपशील',
    'page.medicineDetail.sub': 'औषधे › FEFO बॅचेस आणि ऑडिट नोंद',
    'page.orders.title': 'क्लिनिकल औषध वितरण',
    'page.orders.sub': 'ओपीडी प्रिस्क्रिप्शन, वॉर्ड वितरण व FEFO ट्रॅकिंग',
    'page.sales.title': 'क्लिनिकल विश्लेषण',
    'page.sales.sub': 'औषध वितरण मूल्य, वॉर्ड वापर व तासानुसार मागणी',
    'page.customers.title': 'रुग्ण व वॉर्ड नोंदणी',
    'page.customers.sub': 'ओपीडी UHID नोंदणी व रुग्णालय वॉर्ड खाती',
    'page.payments.title': 'बिलिंग खातेवही',
    'page.payments.sub': 'ओपीडी रोख/UPI, वॉर्ड बिलिंग आणि CGHS TPA व्यवहार',
    'page.stock.title': 'साठा व ऑडिट',
    'page.stock.sub': 'FEFO व शेड्यूल H1 वितरण ऑडिट नोंदी',
    'page.alerts.title': 'अलर्ट केंद्र',
    'page.alerts.sub': 'कालबाह्यता आणि कमी साठा क्लिनिकल निरीक्षण',
    'page.reorders.title': 'पुरवठादार पुनर्ऑर्डर',
    'page.reorders.sub': 'स्वयंचलित खरेदी ऑर्डर व साठा पुनर्भरणा',
    'page.settings.title': 'सेटिंग्ज',
    'page.settings.sub': 'भाषा, अलर्ट मर्यादा आणि SMTP ईमेल नियंत्रण',
    'page.profile.title': 'माझे प्रोफाइल',
    'page.profile.sub': 'तुमची माहिती आणि खाते प्राधान्ये व्यवस्थापित करा',
    'page.users.title': 'वापरकर्ता व्यवस्थापन',
    'page.users.sub': 'प्रशासन › कर्मचारी व भूमिका नियंत्रण',

    'kpi.monthlyDispensing': 'मासिक वितरण मूल्य',
    'kpi.activePatientsWards': 'सक्रिय रुग्ण व वॉर्ड',
    'kpi.prescriptionsReorders': 'प्रिस्क्रिप्शन व पुनर्ऑर्डर',
    'kpi.sinceLastMonth': 'मागील महिन्यापासून',
    'chart.dispensingTrend': 'रुग्णालय वितरण प्रमाण',
    'chart.topDispensed': 'सर्वाधिक वितरित औषधे',
    'table.latestDispensing': 'अलीकडील प्रिस्क्रिप्शन व वॉर्ड वितरण',
    'settings.heading': 'रुग्णालय फार्मसी सेटिंग्ज',
    'settings.languageLabel': 'इंटरफेस भाषा',
    'settings.languageDesc': 'MediTrack इंटरफेस इंग्रजी, हिंदी आणि मराठी मध्ये बदला',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('meditrack_lang');
    return saved && TRANSLATIONS[saved] ? saved : 'English';
  });

  const setLanguage = (lang) => {
    const next = TRANSLATIONS[lang] ? lang : 'English';
    setLanguageState(next);
    localStorage.setItem('meditrack_lang', next);
  };

  const t = (key, fallback = '') => {
    const dict = TRANSLATIONS[language] || TRANSLATIONS.English;
    return dict[key] ?? TRANSLATIONS.English[key] ?? fallback ?? key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
