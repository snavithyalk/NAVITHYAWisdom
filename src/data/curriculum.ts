import { FinalMCQItem, GradeCategory, SubjectKey, Teacher } from '../types';
import {
  buildAllGradeSyllabusQuestions,
  normalizeQuestionStem,
} from './gradeQuestionsBuilder';
import {
  EDUPUB_PORTAL_URL,
  GRADE_1_BUDDHISM_PDF,
  getEdupubBookRef,
  getOnScreenLesson,
  getSchoolPaperForGrade,
  getSchoolPaperForSubject,
} from './edupubSyllabus';

export {
  EDUPUB_PORTAL_URL,
  GRADE_1_BUDDHISM_PDF,
  getEdupubBookRef,
  getOnScreenLesson,
  getSchoolPaperForGrade,
  getSchoolPaperForSubject,
  normalizeQuestionStem,
};

export const GRADES_LIST: GradeCategory[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  '11',
];

export function normalizeGrade(grade: string | undefined): GradeCategory {
  if (
    grade === '1' ||
    grade === '2' ||
    grade === '3' ||
    grade === '4' ||
    grade === '5' ||
    grade === '6' ||
    grade === '7' ||
    grade === '8' ||
    grade === '9' ||
    grade === '10' ||
    grade === '11'
  ) {
    return grade;
  }
  if (grade === '0-5') return '5';
  if (grade === '10-11') return '10';
  return '6';
}

export function getFeePackageForGrade(grade: string | undefined): {
  tierLabel: string;
  amount: number;
  pkgValue: string;
} {
  const gNum = parseInt(normalizeGrade(grade), 10);
  if (gNum <= 5) {
    return { tierLabel: '1 - 5 ශ්‍රේණි (Primary)', amount: 1000, pkgValue: '0 - 5 වසර (Rs. 1,000)' };
  }
  if (gNum <= 9) {
    return { tierLabel: '6 - 9 ශ්‍රේණි (Junior Secondary)', amount: 1500, pkgValue: '6 - 9 වසර (Rs. 1,500)' };
  }
  return { tierLabel: '10 - 11 ශ්‍රේණි (G.C.E. O/L)', amount: 2000, pkgValue: '10 - 11 වසර (Rs. 2,000)' };
}

export const GRADE_LABELS: Record<GradeCategory, string> = {
  '1': '1 ශ්‍රේණිය (Grade 1)',
  '2': '2 ශ්‍රේණිය (Grade 2)',
  '3': '3 ශ්‍රේණිය (Grade 3)',
  '4': '4 ශ්‍රේණිය (Grade 4)',
  '5': '5 ශ්‍රේණිය (Grade 5)',
  '6': '6 ශ්‍රේණිය (Grade 6)',
  '7': '7 ශ්‍රේණිය (Grade 7)',
  '8': '8 ශ්‍රේණිය (Grade 8)',
  '9': '9 ශ්‍රේණිය (Grade 9)',
  '10': '10 ශ්‍රේණිය (Grade 10 O/L)',
  '11': '11 ශ්‍රේණිය (Grade 11 O/L)',
};

const primarySubjects = (g: number): Array<{ value: Exclude<SubjectKey, 'FreeGK'>; label: string }> => [
  { value: 'Buddhism', label: `බුද්ධ ධර්මය (${g} ශ්‍රේණිය)` },
  { value: 'Sinhala', label: `සිංහල භාෂාව (${g} ශ්‍රේණිය)` },
  { value: 'Mathematics', label: `ගණිතය (${g} ශ්‍රේණිය)` },
  { value: 'Environment', label: `පරිසරය ආශ්‍රිත ක්‍රියාකාරකම් (${g} ශ්‍රේණිය)` },
  { value: 'English', label: `ඉංග්‍රීසි - English (Grade ${g})` },
];

const middleSubjects = (g: number): Array<{ value: Exclude<SubjectKey, 'FreeGK'>; label: string }> => [
  { value: 'Buddhism', label: `බුද්ධ ධර්මය (${g} ශ්‍රේණිය)` },
  { value: 'Sinhala', label: `සිංහල භාෂාව හා සාහිත්‍යය (${g} ශ්‍රේණිය)` },
  { value: 'Mathematics', label: `ගණිතය (${g} ශ්‍රේණිය)` },
  { value: 'Science', label: `විද්‍යාව (${g} ශ්‍රේණිය)` },
  { value: 'English', label: `English (Grade ${g})` },
  { value: 'History', label: `ඉතිහාසය (${g} ශ්‍රේණිය)` },
  { value: 'Geography', label: `භූගෝල විද්‍යාව (${g} ශ්‍රේණිය)` },
  { value: 'Civics', label: `පුරවැසි අධ්‍යාපනය (${g} ශ්‍රේණිය)` },
  { value: 'ICT', label: `තොරතුරු තාක්ෂණය - ICT (${g} ශ්‍රේණිය)` },
  { value: 'Health', label: `සෞඛ්‍යය හා ශාරීරික අධ්‍යාපනය (${g} ශ්‍රේණිය)` },
];

const olSubjects = (g: number): Array<{ value: Exclude<SubjectKey, 'FreeGK'>; label: string }> => [
  ...middleSubjects(g),
  { value: 'Commerce', label: `ව්‍යාපාර හා ගිණුම්කරණ අධ්‍යයනය (${g} O/L)` },
];

export const SUBJECTS_BY_GRADE: Record<
  GradeCategory,
  Array<{ value: Exclude<SubjectKey, 'FreeGK'>; label: string }>
> = {
  '1': primarySubjects(1),
  '2': primarySubjects(2),
  '3': primarySubjects(3),
  '4': primarySubjects(4),
  '5': primarySubjects(5),
  '6': middleSubjects(6),
  '7': middleSubjects(7),
  '8': middleSubjects(8),
  '9': middleSubjects(9),
  '10': olSubjects(10),
  '11': olSubjects(11),
};

export const SUBJECT_DISPLAY_NAMES: Record<Exclude<SubjectKey, 'FreeGK'>, string> = {
  Buddhism: 'බුද්ධ ධර්මය (Buddhism)',
  Sinhala: 'සිංහල (Sinhala)',
  Mathematics: 'ගණිතය (Mathematics)',
  Environment: 'පරිසරය (Environment)',
  Science: 'විද්‍යාව (Science)',
  English: 'ඉංග්‍රීසි (English)',
  History: 'ඉතිහාසය (History)',
  Geography: 'භූගෝල විද්‍යාව (Geography)',
  Civics: 'පුරවැසි අධ්‍යාපනය (Civics)',
  ICT: 'තොරතුරු තාක්ෂණය (ICT)',
  Health: 'සෞඛ්‍යය හා ශාරීරික අධ්‍යාපනය (Health)',
  Commerce: 'ව්‍යාපාර හා ගිණුම්කරණය (Commerce)',
  General: 'සාමාන්‍ය දැනීම (General)',
};

export const DEFAULT_TEACHERS: Teacher[] = [
  { id: 'T1', name: 'Mr. Nuwan Wickramasinghe', subject: 'Mathematics', district: 'Colombo', province: 'Western', qual: 'B.Sc. Mathematics (University of Colombo) - 12 Yrs Exp', contact: '077-4501122 · Colombo & Online', rating: 4.9, isBest: true },
  { id: 'T2', name: 'Mrs. Dilani Jayawardena', subject: 'Science', district: 'Kandy', province: 'Central', qual: 'B.Sc. Special (University of Peradeniya) - 10 Yrs Exp', contact: '071-8893344 · Kandy & Online', rating: 4.9, isBest: true },
  { id: 'T3', name: 'Ms. Tharushi Fernando', subject: 'English', district: 'Gampaha', province: 'Western', qual: 'B.A. English Lit & TESOL Certified - 8 Yrs Exp', contact: '076-2239988 · Negombo / Gampaha', rating: 4.8, isBest: true },
  { id: 'T4', name: 'Mr. Sarath Gunasekara', subject: 'Sinhala', district: 'Galle', province: 'Southern', qual: 'B.A. (Hons) Sinhala (Ruhuna University) - 15 Yrs Exp', contact: '071-5567788 · Galle & Online', rating: 4.9, isBest: true },
  { id: 'T5', name: 'Mr. Kasun Madushanka', subject: 'ICT', district: 'Kurunegala', province: 'North Western', qual: 'B.I.T. (UCSC) & Software Engineer - 7 Yrs Exp', contact: '077-9901234 · Kurunegala & Online', rating: 4.9, isBest: true },
  { id: 'T6', name: 'Ven. / Mr. Dhammika Rathnayake', subject: 'Buddhism', district: 'Galle', province: 'Southern', qual: 'B.A. Buddhist Studies & Daham Pasala Principal - 14 Yrs Exp', contact: '071-4123456 · Galle & Online', rating: 4.9, isBest: true },
  { id: 'T7', name: 'Mrs. Anusha Ratnayake', subject: 'Environment', district: 'Matara', province: 'Southern', qual: 'Primary Education Diploma (NIE) - 11 Yrs Exp', contact: '071-3345566 · Matara & Online', rating: 4.9, isBest: true },
  { id: 'T8', name: 'Mr. Roshan Wijesinghe', subject: 'History', district: 'Anuradhapura', province: 'North Central', qual: 'B.A. (Hons) History (Peradeniya) - 10 Yrs Exp', contact: '077-6678899 · Anuradhapura & Online', rating: 4.8, isBest: true },
  { id: 'T9', name: 'Mrs. Maheshika Perera', subject: 'Geography', district: 'Colombo', province: 'Western', qual: 'M.A. Geography (Colombo) - 12 Yrs Exp', contact: '071-7789900 · Nugegoda', rating: 4.8, isBest: true },
  { id: 'T10', name: 'Mr. S. Kuganathan', subject: 'Civics', district: 'Jaffna', province: 'Northern', qual: 'LL.B. & Civic Education Lecturer - 9 Yrs Exp', contact: '077-2345678 · Jaffna & Online', rating: 4.8, isBest: true },
  { id: 'T11', name: 'Mrs. Chamari Senanayake', subject: 'Health', district: 'Kalutara', province: 'Western', qual: 'B.Sc. Sports & Physical Education - 9 Yrs Exp', contact: '071-4456677 · Kalutara & Online', rating: 4.8, isBest: true },
  { id: 'T12', name: 'Mr. Duminda Bandara', subject: 'Commerce', district: 'Badulla', province: 'Uva', qual: 'B.Com. (Hons) & AAT Passed Finalist - 11 Yrs Exp', contact: '077-8877665 · Badulla & Online', rating: 4.9, isBest: true },
  { id: 'T13', name: 'Mrs. Nirosha Kumari', subject: 'General', district: 'Ratnapura', province: 'Sabaragamuwa', qual: 'B.Ed. General Knowledge & Scholarship - 13 Yrs Exp', contact: '071-9988776 · Ratnapura', rating: 4.8, isBest: true },
];

export const buildQuestionBank = buildAllGradeSyllabusQuestions;

// 10 Unique Final Syllabus MCQs per exact Grade 1..11 (completely separate from the 3,490-question learn bank)
export const FINAL_MCQS_BY_GRADE: Record<GradeCategory, FinalMCQItem[]> = {
  '1': [
    { q: '1. [1 ශ්‍රේණිය බුද්ධ ධර්මය] සිදුහත් බෝසතාණන් වහන්සේගේ උපත සිදු වූ සල් උයනේ නම කුමක්ද?', opts: ['ලුම්බිණි සල් උයන', 'ඉසිපතන උයන', 'මහමෙවුනා උයන', 'වේළුවනාරාමය'], ans: 0 },
    { q: '2. [1 ශ්‍රේණිය බුද්ධ ධර්මය] රාහුල පොඩි හාමුදුරුවන්ගෙන් අපට ගත හැකි ප්‍රධාන ආදර්ශය කුමක්ද?', opts: ['සැමවිටම සත්‍යය කතා කිරීම', 'කේලාම් කීම', 'ප්‍රමාද වී පාසල් යාම', 'කෝප වීම'], ans: 0 },
    { q: '3. [1 ශ්‍රේණිය ගණිතය] 8 + 9 හි එකතුව කීයද?', opts: ['17', '15', '18', '16'], ans: 0 },
    { q: '4. [1 ශ්‍රේණිය ගණිතය] 16 - 7 හි අගය කීයද?', opts: ['9', '8', '10', '7'], ans: 0 },
    { q: "5. [1 ශ්‍රේණිය සිංහල] 'මල' යන්නෙහි බහුවචන රූපය කුමක්ද?", opts: ['මල්', 'මලවල්', 'මලි', 'මල්ස්'], ans: 0 },
    { q: "6. [1 ශ්‍රේණිය සිංහල] 'අලුත්' යන්නෙහි විරුද්ධ පදය තෝරන්න:", opts: ['පරණ', 'සුදු', 'ලස්සන', 'හොඳ'], ans: 0 },
    { q: '7. [1 ශ්‍රේණිය පරිසරය] දත් පිරිසිදුව තබා ගැනීමට දිනපතා භාවිත කළ යුත්තේ කුමක්ද?', opts: ['දත් බුරුසුව හා දන්තාලේප', 'පනාව', 'සපත්තු', 'කතුර'], ans: 0 },
    { q: '8. [1 ශ්‍රේණිය පරිසරය] රාත්‍රියේ අහසේ දැකගත හැකි දේ කුමක්ද?', opts: ['සඳ සහ තරු', 'සූර්යයා', 'දේදුන්න', 'වැසි පමණි'], ans: 0 },
    { q: '9. [Grade 1 English] Which letter comes right after G in the alphabet?', opts: ['H', 'F', 'I', 'J'], ans: 0 },
    { q: '10. [Grade 1 English] What colour is a ripe papaya inside?', opts: ['Orange', 'Blue', 'Purple', 'Black'], ans: 0 },
  ],
  '2': [
    { q: '1. [2 ශ්‍රේණිය බුද්ධ ධර්මය] පොසොන් පුන් පොහෝ දින මිහිඳු හිමියන් වැඩම කළේ කොතැනටද?', opts: ['මිහින්තලයට', 'කැලණියට', 'සීගිරියට', 'ගාල්ලට'], ans: 0 },
    { q: '2. [2 ශ්‍රේණිය බුද්ධ ධර්මය] බුදුරදුන්ට පූජා කරන මල් මැලවී යන බව දකිමින් අප සිහි කළ යුත්තේ කුමක්ද?', opts: ['අනිත්‍ය ස්වභාවය', 'ලෝභකම', 'තරහව', 'අහංකාරය'], ans: 0 },
    { q: '3. [2 ශ්‍රේණිය ගණිතය] 34 + 28 හි එකතුව කීයද?', opts: ['62', '52', '64', '58'], ans: 0 },
    { q: '4. [2 ශ්‍රේණිය ගණිතය] 4 × 7 හි ගුණිතය කීයද?', opts: ['28', '24', '32', '21'], ans: 0 },
    { q: '5. [2 ශ්‍රේණිය සිංහල] සිංහල හෝඩිය ආරම්භ වන පළමු ස්වර අක්ෂරය කුමක්ද?', opts: ['අ', 'ක', 'ඉ', 'ම'], ans: 0 },
    { q: '6. [2 ශ්‍රේණිය සිංහල] වාක්‍යයක් අවසානයේ තබන විරාම ලකුණ කුමක්ද?', opts: ['තිත (.)', 'කොමාව (,)', 'ප්‍රශ්න ලකුණ', 'තිරස් ඉර'], ans: 0 },
    { q: '7. [2 ශ්‍රේණිය පරිසරය] ගොවියාට කුඹුරු හෑමට පෙර සිට උදව් වූ සතා කවුද?', opts: ['මී හරකා', 'සිංහයා', 'කිඹුලා', 'මුවා'], ans: 0 },
    { q: '8. [2 ශ්‍රේණිය පරිසරය] ලිපි බෙදා දෙන රාජ්‍ය සේවකයා කවුද?', opts: ['තැපැල්කරු', 'වෛද්‍යවරයා', 'වඩු කාර්මිකයා', 'පෙදරේරුවා'], ans: 0 },
    { q: '9. [Grade 2 English] How many vowels are there in the English alphabet?', opts: ['5', '6', '4', '7'], ans: 0 },
    { q: "10. [Grade 2 English] What is the plural of 'Baby'?", opts: ['Babies', 'Babys', 'Babieses', 'Baby'], ans: 0 },
  ],
  '3': [
    { q: '1. [3 ශ්‍රේණිය බුද්ධ ධර්මය] සිඟාලෝවාද සූත්‍රය අනුව දරුවන්ගේ පළමු ගුරුවරුන් කවුද?', opts: ['දෙමාපියන්', 'අසල්වැසියන්', 'මිතුරන්', 'වෙළෙඳුන්'], ans: 0 },
    { q: '2. [3 ශ්‍රේණිය බුද්ධ ධර්මය] ඇසළ පුන් පොහෝ දිනයේ සිදු වූ ප්‍රධාන සිදුවීමක් තෝරන්න:', opts: ['ප්‍රථම ධර්ම දේශනාව (ධම්මචක්කප්පවත්තන සූත්‍රය)', 'ලුම්බිණි උපත', 'බුද්ධත්වය', 'පරිනිර්වාණය'], ans: 0 },
    { q: '3. [3 ශ්‍රේණිය ගණිතය] 345 + 255 කීයද?', opts: ['600', '590', '610', '500'], ans: 0 },
    { q: '4. [3 ශ්‍රේණිය ගණිතය] කිලෝග්‍රෑම් 2 ක් ග්‍රෑම් වලින් කීයද?', opts: ['2000 g', '200 g', '20 g', '500 g'], ans: 0 },
    { q: '5. [3 ශ්‍රේණිය සිංහල] ක්‍රියා පදයක් හඳුනාගන්න:', opts: ['දුවයි', 'ලස්සන', 'මේසය', 'විශාල'], ans: 0 },
    { q: '6. [3 ශ්‍රේණිය සිංහල] සුනඛයා යන්නට සමාන පදයක් තෝරන්න:', opts: ['බල්ලා', 'පූසා', 'ගිරවා', 'අලියා'], ans: 0 },
    { q: '7. [3 ශ්‍රේණිය පරිසරය] ජලය අපවිත්‍ර වීම වැළැක්වීමට කළ යුත්තේ:', opts: ['කුණු කසළ ඇළ දොළ වලට නොදැමීම', 'තෙල් ජලයට දැමීම', 'පොලිතීන් විසි කිරීම', 'ජලය නාස්ති කිරීම'], ans: 0 },
    { q: '8. [3 ශ්‍රේණිය පරිසරය] ලංකාවේ ජාතික කොඩියේ කහ පැහැති සිංහයා ඉදිරියේ ඇති බෝ කොළ ගණන කීයද?', opts: ['4', '2', '6', '8'], ans: 0 },
    { q: "9. [Grade 3 English] Complete: 'She ___ reading a storybook now.'", opts: ['is', 'are', 'am', 'were'], ans: 0 },
    { q: "10. [Grade 3 English] Preposition: 'The ball is ___ the box' (ඇතුළේ):", opts: ['in', 'above', 'behind', 'after'], ans: 0 },
  ],
  '4': [
    { q: '1. [4 ශ්‍රේණිය බුද්ධ ධර්මය] අන් අයගේ දියුණුව දැක සතුටු වීම කුමන බ්‍රහ්ම විහරණයද?', opts: ['මුදිතාව', 'මෛත්‍රිය', 'කරුණාව', 'උපේක්ෂාව'], ans: 0 },
    { q: '2. [4 ශ්‍රේණිය බුද්ධ ධර්මය] කඨින චීවර පූජාව පවත්වන මාසය හෙවත් චීවර මාසය ආරම්භ වන පොහොය:', opts: ['වප් පොහොය', 'වෙසක් පොහොය', 'පොසොන් පොහොය', 'බක් පොහොය'], ans: 0 },
    { q: '3. [4 ශ්‍රේණිය ගණිතය] පැත්තක දිග 9 cm වන සමචතුරස්‍රයක පරිමිතිය කීයද?', opts: ['36 cm', '18 cm', '81 cm', '27 cm'], ans: 0 },
    { q: '4. [4 ශ්‍රේණිය ගණිතය] 12 × 8 හි අගය කීයද?', opts: ['96', '84', '108', '88'], ans: 0 },
    { q: '5. [4 ශ්‍රේණිය සිංහල] "ළමයි ක්‍රීඩා කරති" යන වාක්‍යයේ ආඛ්‍යාත පදය කුමක්ද?', opts: ['කරති', 'ළමයි', 'ක්‍රීඩා', 'සියල්ල'], ans: 0 },
    { q: '6. [4 ශ්‍රේණිය සිංහල] "වැඩි හිටියන්ට ගරු කිරීම" යන්නෙන් අදහස් වන යහපත් ගුණාංගය:', opts: ['ආචාරශීලී බව', 'අහංකාරකම', 'කලබලකාරී බව', 'අලසකම'], ans: 0 },
    { q: '7. [4 ශ්‍රේණිය පරිසරය] පරිසරයේ ආහාර දාමයක මුලින්ම සිටින නිෂ්පාදකයෝ කවරහුද?', opts: ['හරිත ශාක', 'මාංශ භක්ෂකයෝ', 'දිලීර', 'කුරුල්ලන්'], ans: 0 },
    { q: '8. [4 ශ්‍රේණිය පරිසරය] ශ්‍රී ලංකාවේ මුහුදු සීමාවක් නොමැති පළාතක් තෝරන්න:', opts: ['මධ්‍යම පළාත', 'බස්නාහිර පළාත', 'දකුණු පළාත', 'උතුරු පළාත'], ans: 0 },
    { q: "9. [Grade 4 English] Simple Past Tense of 'Buy' is:", opts: ['Bought', 'Buyed', 'Buys', 'Buying'], ans: 0 },
    { q: '10. [Grade 4 English] Comparative degree of "Tall" is:', opts: ['Taller', 'Tallest', 'More tall', 'Tally'], ans: 0 },
  ],
  '5': [
    { q: '1. [5 ශ්‍රේණිය බුද්ධ ධර්මය] අනුරාධපුර ජය ශ්‍රී මහා බෝධි දක්ෂිණ ශාඛාව වැඩමවූ තෙරණින් වහන්සේ කවුද?', opts: ['සංඝමිත්තා මහරහත් තෙරණින් වහන්සේ', 'මහා ප්‍රජාපතී ගෝතමී තෙරණිය', 'උත්පලවණ්ණා තෙරණිය', 'ඛේමා තෙරණිය'], ans: 0 },
    { q: '2. [5 ශ්‍රේණිය බුද්ධ ධර්මය] පළමුවන රජතුමා වූ දේවානම්පියතිස්ස රජු දවස බුදු දහම ලැබුණු පොහොය:', opts: ['පොසොන් පොහොය', 'වෙසක් පොහොය', 'දුරුතු පොහොය', 'නවම් පොහොය'], ans: 0 },
    { q: '3. [5 ශ්‍රේණිය ශිෂ්‍යත්ව ගණිතය] දිග 14 cm හා පළල 6 cm වන සෘජුකෝණාස්‍රයක වර්ගඵලය කීයද?', opts: ['84 cm²', '40 cm²', '20 cm²', '48 cm²'], ans: 0 },
    { q: '4. [5 ශ්‍රේණිය ශිෂ්‍යත්ව ගණිතය] 1/2 + 1/4 හි එකතුව කුමක්ද?', opts: ['3/4', '2/6', '1/6', '4/4'], ans: 0 },
    { q: '5. [5 ශ්‍රේණිය සිංහල] "ගඟ + ඉවුර" සන්ධි වූ විට නිවැරදි පදය කුමක්ද?', opts: ['ගංඉවුර', 'ගඟඉවුර', 'ගගිවුර', 'ගංගවුර'], ans: 0 },
    { q: "6. [5 ශ්‍රේණිය සිංහල] 'වෛද්‍යවරයා' යන්නට බහුවචන පදය කුමක්ද?", opts: ['වෛද්‍යවරු', 'වෛද්‍යයෝ', 'වෛද්‍යවර', 'වෛද්‍යවල්'], ans: 0 },
    { q: '7. [5 ශ්‍රේණිය පරිසරය] ක්ෂීරපායී සතුන් තම පැටවුන් පෝෂණය කරන්නේ:', opts: ['මව් කිරෙන්', 'පස් වලින්', 'කොළ වලින්', 'මල් පැණි වලින්'], ans: 0 },
    { q: '8. [5 ශ්‍රේණිය පරිසරය] අපේ ජාතික ගීය ප්‍රථම වරට ගායනා කරන විට ආරම්භ වන පදය:', opts: ['ශ්‍රී ලංකා මාතා', 'හෙළ ජාතික අභිමානේ', 'දන්නෝ බුදුන්ගේ', 'ජය මංගල ගාථා'], ans: 0 },
    { q: "9. [Grade 5 English] Plural of 'Mango' is:", opts: ['Mangoes', 'Mangos', 'Mangies', 'Mango'], ans: 0 },
    { q: '10. [Grade 5 English] Choose the correct conjunction: "I was tired, ___ I finished my homework."', opts: ['but', 'or', 'because', 'if'], ans: 0 },
  ],
  '6': [
    { q: '1. [6 ශ්‍රේණිය ගණිතය] 2x + 6 = 22 නම් x කීයද?', opts: ['8', '11', '14', '6'], ans: 0 },
    { q: '2. [6 ශ්‍රේණිය විද්‍යාව] ඝන ද්‍රව්‍යයක් ද්‍රව අවස්ථාවට පත් නොවී කෙළින්ම වායුවක් වීමේ ක්‍රියාවලිය:', opts: ['ඌර්ධවපාතනය (Sublimation)', 'ඝනීභවනය', 'වාෂ්පීභවනය', 'විලයනය'], ans: 0 },
    { q: '3. [6 ශ්‍රේණිය බුද්ධ ධර්මය] අගසව් සැරියුත් මහරහතන් වහන්සේ ප්‍රඥාවෙන් අග්‍ර වූ අතර මුගලන් හිමි අග්‍ර වූයේ:', opts: ['ඍද්ධි බලයෙන්', 'ධූතාංගයෙන්', 'විනයෙන්', 'බහුශ්‍රැත භාවයෙන්'], ans: 0 },
    { q: '4. [6 ශ්‍රේණිය ඉතිහාසය] අනුරාධපුරයේ පළමු විධිමත් නගර නිර්මාණකරුවා ලෙස සැලකෙන්නේ කවුද?', opts: ['පණ්ඩුකාභය රජතුමා', 'දේවානම්පියතිස්ස රජතුමා', 'විජය රජතුමා', 'කාවන්තිස්ස රජතුමා'], ans: 0 },
    { q: '5. [6 ශ්‍රේණිය භූගෝල විද්‍යාව] සූර්යයා වටා පෘථිවිය ගමන් කරන ගමන් මාර්ගය හඳුන්වන්නේ කෙසේද?', opts: ['කක්ෂය (Orbit)', 'අක්ෂය', 'සමකය', 'ධ්‍රැවය'], ans: 0 },
    { q: '6. [6 ශ්‍රේණිය ICT] 1 Nibble එකකට අයත් Bits ගණන කීයද?', opts: ['4', '8', '16', '2'], ans: 0 },
    { q: '7. [6 ශ්‍රේණිය සෞඛ්‍යය] අපේ ශරීරයට ප්‍රධාන වශයෙන් ක්ෂණික ශක්තිය සපයන පෝෂකය කුමක්ද?', opts: ['කාබෝහයිඩ්‍රේට් (පිෂ්ඨය)', 'විටමින් K', 'ජලය', 'තන්තු'], ans: 0 },
    { q: '8. [6 ශ්‍රේණිය පුරවැසි] පවුලේ සාමාජිකයන් අතර සමගිය පවත්වා ගැනීමට වැදගත්ම වන්නේ:', opts: ['අන්‍යෝන්‍ය ගෞරවය හා සන්නිවේදනය', 'කලහ කිරීම', 'ආත්මාර්ථකාමී බව', 'අනෙකා නොතැකීම'], ans: 0 },
    { q: "9. [Grade 6 English] Past tense of 'Choose' is:", opts: ['Chose', 'Choosed', 'Chosen', 'Choosing'], ans: 0 },
    { q: "10. [6 ශ්‍රේණිය සිංහල] 'වෛද්‍යවරයා' යන්නට සමාන පදයක් තෝරන්න:", opts: ['වෙදැදුරු', 'ගොවියා', 'ශිල්පියා', 'සෙනෙවියා'], ans: 0 },
  ],
  '7': [
    { q: '1. [7 ශ්‍රේණිය ගණිතය] රු. 800 කින් 25% ක් කීයද?', opts: ['රු. 200', 'රු. 150', 'රු. 250', 'රු. 400'], ans: 0 },
    { q: '2. [7 ශ්‍රේණිය විද්‍යාව] සූර්යග්‍රහණයක් සිදු වන්නේ කුමක් මැදි වූ විටද?', opts: ['චන්ද්‍රයා පෘථිවිය හා සූර්යයා අතරට පැමිණි විට', 'පෘථිවිය සඳ හා හිරු අතරට', 'සූර්යයා පෘථිවිය හා සඳ අතරට', 'අඟහරු අතරට'], ans: 0 },
    { q: '3. [7 ශ්‍රේණිය බුද්ධ ධර්මය] දස කුසල කර්ම අතර මනසින් සිදු කරන කුසල කර්ම ගණන කීයද?', opts: ['3 කි (අනභිජ්ඣා, අව්‍යාපාද, සම්මා දිට්ඨි)', '4 කි', '2 කි', '5 කි'], ans: 0 },
    { q: '4. [7 ශ්‍රේණිය ඉතිහාසය] සීගිරි කැටපත් පවුර මත ලියවී ඇති පැරණි සිංහල කවි හඳුන්වන්නේ:', opts: ['සීගිරි කුරුටු ගී', 'සන්දේශ කාව්‍ය', 'ජාතක කතා', 'ශතක කාව්‍ය'], ans: 0 },
    { q: '5. [7 ශ්‍රේණිය භූගෝල විද්‍යාව] ශ්‍රී ලංකාවේ තෙත් කලාපයේ ප්‍රධාන වශයෙන් වැවෙන ස්වාභාවික වෘක්ෂලතා:', opts: ['නිවර්තන සදාහරිත වැසි වනාන්තර', 'කටු පඳුරු', 'ටුන්ඩ්‍රා වනාන්තර', 'සවානා තණබිම් පමණි'], ans: 0 },
    { q: '6. [7 ශ්‍රේණිය ICT] දත්ත සමුදාය (Database) කළමනාකරණ මෘදුකාංගයක් තෝරන්න:', opts: ['LibreOffice Base / MS Access', 'MS Paint', 'VLC Media Player', 'Notepad'], ans: 0 },
    { q: '7. [7 ශ්‍රේණිය සෞඛ්‍යය] අස්ථි හා දත් වර්ධනයට ඉතා වැදගත් වන විටමිනය හා ඛනිජ ලවණය:', opts: ['විටමින් D හා කැල්සියම්', 'විටමින් K හා යකඩ', 'විටමින් C හා සෝඩියම්', 'විටමින් E හා අයඩින්'], ans: 0 },
    { q: '8. [7 ශ්‍රේණිය පුරවැසි] පාසලේ ශිෂ්‍ය නායක මණ්ඩලයක් පත් කිරීමෙන් දරුවන් තුළ වර්ධනය වන්නේ:', opts: ['නායකත්වය හා වගකීම', 'අලසකම', 'ආත්මාර්ථය', 'ගැටුම්කාරී බව'], ans: 0 },
    { q: "9. [Grade 7 English] Plural of 'Woman' is:", opts: ['Women', 'Womans', 'Womens', 'Womanes'], ans: 0 },
    { q: '10. [7 ශ්‍රේණිය සිංහල] "රැකවරණය" යන පදයේ නිවැරදි විරුද්ධ අර්ථය දෙන පදය කුමක්ද?', opts: ['අනාරක්ෂිත බව', 'සුරක්ෂිත බව', 'පෝෂණය', 'ආරක්ෂාව'], ans: 0 },
  ],
  '8': [
    { q: '1. [8 ශ්‍රේණිය ගණිතය] සෘජුකෝණී ත්‍රිකෝණයක කෙටි පාද 6 cm හා 8 cm නම් කර්ණයේ දිග කීයද?', opts: ['10 cm', '14 cm', '12 cm', '48 cm'], ans: 0 },
    { q: '2. [8 ශ්‍රේණිය විද්‍යාව] ධ්වනි තරංග ගමන් කළ නොහැකි මාධ්‍යය කුමක්ද?', opts: ['රික්තය (Vacuum)', 'වාතය', 'ජලය', 'වානේ'], ans: 0 },
    { q: '3. [8 ශ්‍රේණිය බුද්ධ ධර්මය] මිහිඳු මහරහතන් වහන්සේ දේශනා කළ ප්‍රථම ධර්ම දේශනාව කුමක්ද?', opts: ['චුල්ලහත්ථිපදෝපම සූත්‍රය', 'ධම්මචක්කප්පවත්තන සූත්‍රය', 'සතිපට්ඨාන සූත්‍රය', 'ආදිත්තපරියාය සූත්‍රය'], ans: 0 },
    { q: '4. [8 ශ්‍රේණිය ඉතිහාසය] පැරණි ලෝකයේ මිසර ශිෂ්ටාචාරයේ රජවරුන්ගේ සොහොන් කොත් හඳුන්වන නම:', opts: ['පිරමීඩ', 'සිගුරාට්', 'පැන්තියන්', 'කොලෝසියම'], ans: 0 },
    { q: '5. [8 ශ්‍රේණිය භූගෝල විද්‍යාව] ග්‍රහලෝක අතරින් විශාලත්වයෙන් විශාලතම ග්‍රහලෝකය කුමක්ද?', opts: ['බ්‍රහස්පති (Jupiter)', 'සෙනසුරු', 'පෘථිවිය', 'අඟහරු'], ans: 0 },
    { q: '6. [8 ශ්‍රේණිය ICT] පරිගණකයේ මූලික තාර්කික හා ගණිත කර්ම සිදු කරන CPU කොටස:', opts: ['ALU (Arithmetic Logic Unit)', 'ROM', 'Monitor', 'HDD'], ans: 0 },
    { q: '7. [8 ශ්‍රේණිය සෞඛ්‍යය] වොලිබෝල් තරඟයකදී එක් පිලකට ක්‍රීඩා පිටියේ සිටින ක්‍රීඩකයින් ගණන:', opts: ['6', '7', '11', '9'], ans: 0 },
    { q: '8. [8 ශ්‍රේණිය පුරවැසි] ශ්‍රී ලංකාවේ ජනසතු සේවා සපයන පළාත් පාලන ආයතනයක් නොවන්නේ:', opts: ['වාණිජ බැංකු ශාඛාව', 'මහ නගර සභාව', 'නගර සභාව', 'ප්‍රාදේශීය සභාව'], ans: 0 },
    { q: "9. [Grade 8 English] Choose the correct past participle of 'See':", opts: ['Seen', 'Saw', 'Sees', 'Seeing'], ans: 0 },
    { q: '10. [8 ශ්‍රේණිය සිංහල] අතීත කාල ක්‍රියා පදයක් තෝරන්න:', opts: ['ලිව්වේය', 'ලියයි', 'ලියන්නේය', 'ලියමි'], ans: 0 },
  ],
  '9': [
    { q: '1. [9 ශ්‍රේණිය ගණිතය] 3² × 3³ හි අගය කුමක්ද?', opts: ['243 (3⁵)', '81 (3⁴)', '27 (3³)', '729 (3⁶)'], ans: 0 },
    { q: '2. [9 ශ්‍රේණිය විද්‍යාව] විද්‍යුත් ප්‍රතිරෝධය මැනීමේ SI ඒකකය කුමක්ද?', opts: ['ඕම් (Ohm - Ω)', 'ඇම්පියර් (A)', 'වෝල්ට් (V)', 'වොට් (W)'], ans: 0 },
    { q: '3. [9 ශ්‍රේණිය බුද්ධ ධර්මය] සිඟාලෝවාද සූත්‍රයේ "පෙරදිග" ලෙස සංකේතවත් කර ඇත්තේ කවුරුන්ද?', opts: ['දෙමාපියන්', 'ගුරුවරුන්', 'මිතුරන්', 'පැවිදි උතුමන්'], ans: 0 },
    { q: '4. [9 ශ්‍රේණිය ඉතිහාසය] යාපහුව රාජධානිය පිහිටුවූ ශ්‍රේෂ්ඨ සිංහල රජතුමා කවුද?', opts: ['පළමුවන බුවනෙකබාහු රජතුමා', 'හයවන පරාක්‍රමබාහු', 'කාශ්‍යප රජතුමා', 'විජයබාහු රජතුමා'], ans: 0 },
    { q: '5. [9 ශ්‍රේණිය භූගෝල විද්‍යාව] භූමිකම්පා තරංග මැනීමට භාවිත කරන පරිමාණය කුමක්ද?', opts: ['රික්ටර් පරිමාණය', 'pH පරිමාණය', 'සෙල්සියස් පරිමාණය', 'මෝස් පරිමාණය'], ans: 0 },
    { q: '6. [9 ශ්‍රේණිය ICT] දත්ත සන්නිවේදනයේදී එකවර දෙපසටම දත්ත යැවිය හැකි ක්‍රමය (උදා: දුරකථන):', opts: ['Full-Duplex', 'Simplex', 'Half-Duplex only', 'Offline'], ans: 0 },
    { q: '7. [9 ශ්‍රේණිය සෞඛ්‍යය] බෝ නොවන රෝගයක් වන දියවැඩියාව ඇති වීමට ප්‍රධාන හේතුවක් වන්නේ:', opts: ['ඉන්සියුලින් හෝමෝනයේ අඩුපාඩුව හා අහිතකර ආහාර පුරුදු', 'මදුරු දෂ්ටනය', 'වෛරස් ආසාදනය', 'අපිරිසිදු වාතය පමණි'], ans: 0 },
    { q: '8. [9 ශ්‍රේණිය පුරවැසි] ප්‍රජාතන්ත්‍රවාදී මැතිවරණයක ප්‍රධාන ලක්ෂණයක් වන්නේ:', opts: ['නිදහස් හා සාධාරණ රහස් ඡන්දය', 'බලහත්කාරී ඡන්දය', 'ඒකපාර්ශ්වික තීරණ', 'මහජන මතය නොතැකීම'], ans: 0 },
    { q: "9. [Grade 9 English] Identify the synonym for 'Courageous':", opts: ['Brave', 'Timid', 'Lazy', 'Weak'], ans: 0 },
    { q: '10. [9 ශ්‍රේණිය සිංහල] "සුදත් පොතක් මිලදී ගත්තේය" මෙහි කර්තෘ පදය කුමක්ද?', opts: ['සුදත්', 'පොතක්', 'මිලදී', 'ගත්තේය'], ans: 0 },
  ],
  '10': [
    { q: '1. [10 ශ්‍රේණිය O/L ගණිතය] x² - 16 = 0 සමීකරණයේ ධන මූලය කීයද?', opts: ['4', '8', '2', '16'], ans: 0 },
    { q: '2. [10 ශ්‍රේණිය O/L විද්‍යාව] කාබනික සංයෝගවල අනිවාර්ය මූලද්‍රව්‍යය කුමක්ද?', opts: ['කාබන් (C)', 'සෝඩියම් (Na)', 'ක්ලෝරීන් (Cl)', 'හීලියම් (He)'], ans: 0 },
    { q: '3. [10 ශ්‍රේණිය O/L බුද්ධ ධර්මය] චතුරාර්ය සත්‍යයේ තෙවන ආර්ය සත්‍යය (දුක නැති කිරීම) කුමක්ද?', opts: ['දුක්ඛ නිරෝධ ආර්ය සත්‍යය (නිර්වාණය)', 'දුක්ඛ සමුදය', 'දුක්ඛ ආර්ය සත්‍යය', 'ආර්ය අෂ්ටාංගික මාර්ගය'], ans: 0 },
    { q: '4. [10 ශ්‍රේණිය O/L ඉතිහාසය] උඩරට ගිවිසුම අත්සන් කළ වර්ෂය හා මාසය කුමක්ද?', opts: ['1815 මාර්තු 02', '1818 ජනවාරි 04', '1848 ජූලි 26', '1796 පෙබරවාරි 15'], ans: 0 },
    { q: '5. [10 ශ්‍රේණිය O/L භූගෝල විද්‍යාව] පුල්මුඩේ ඛනිජ වැලි නිධියෙන් ලබාගන්නා ප්‍රධාන ඛනිජයක්:', opts: ['ඉල්මනයිට් (Ilmenite)', 'මිනිරන්', 'ඇපටයිට්', 'ගල් අඟුරු'], ans: 0 },
    { q: '6. [10 ශ්‍රේණිය O/L ICT] Octal 10 හි දශමය (Decimal) අගය කීයද?', opts: ['8', '10', '16', '2'], ans: 0 },
    { q: '7. [10 ශ්‍රේණිය O/L වාණිජ] හිමිකරුගේ ප්‍රාග්ධනය රු. 150,000 හා වගකීම් රු. 50,000 නම් මුළු වත්කම් කීයද?', opts: ['රු. 200,000', 'රු. 100,000', 'රු. 50,000', 'රු. 300,000'], ans: 0 },
    { q: '8. [10 ශ්‍රේණිය O/L සිංහල] සැළලිහිණි සන්දේශය රචනා කළ මහා පඬිවරයා කවුද?', opts: ['තොටගමුවේ ශ්‍රී රාහුල හිමි', 'වෑත්තෑවේ හිමි', 'වීදාගම මෛත්‍රෙය හිමි', 'මහානාම හිමි'], ans: 0 },
    { q: "9. [Grade 10 O/L English] Passive voice of 'They will finish the work':", opts: ['The work will be finished by them.', 'The work was finished by them.', 'The work is finished by them.', 'The work will finished by them.'], ans: 0 },
    { q: '10. [10 ශ්‍රේණිය O/L සෞඛ්‍යය] ශරීර ස්කන්ධ දර්ශකය (BMI) ගණනය කරන නිවැරදි සූත්‍රය:', opts: ['බර (kg) ÷ උස² (m²)', 'උස ÷ බර', 'බර × උස', 'බර + උස'], ans: 0 },
  ],
  '11': [
    { q: '1. [11 ශ්‍රේණිය O/L ගණිතය] සෘජුකෝණී ත්‍රිකෝණයක පාද 5 cm සහ 12 cm නම් කර්ණය කීයද?', opts: ['13 cm', '17 cm', '15 cm', '60 cm'], ans: 0 },
    { q: '2. [11 ශ්‍රේණිය O/L විද්‍යාව] සෛලයක ප්‍රවේණික තොරතුරු රැගෙන යන ප්‍රධාන ව්‍යුහය කුමක්ද?', opts: ['වර්ණදේහ (Chromosomes / DNA)', 'රික්තකය', 'ගොල්ගි දේහය', 'සෛල බිත්තිය'], ans: 0 },
    { q: '3. [11 ශ්‍රේණිය O/L බුද්ධ ධර්මය] "හේතුඵල දහම" හෙවත් පටිච්චසමුප්පාදයේ පදනම කුමක්ද?', opts: ['මෙය ඇති කල්හි මෙය වේ (ඉමස්මිං සති ඉදං හෝති)', 'සියල්ල අහම්බෙන් සිදුවේ', 'නියතිවාදය', 'අකිරියවාදය'], ans: 0 },
    { q: '4. [11 ශ්‍රේණිය O/L ඉතිහාසය] වර්තමාන ශ්‍රී ලංකා පාර්ලිමේන්තු සංකීර්ණය ශ්‍රී ජයවර්ධනපුර කෝට්ටේදී විවෘත වූ වර්ෂය:', opts: ['1982', '1972', '1948', '1990'], ans: 0 },
    { q: '5. [11 ශ්‍රේණිය O/L භූගෝල විද්‍යාව] හරිතාගාර ආචරණය හා ගෝලීය උෂ්ණත්වය ඉහළ යාමට ප්‍රධාන වශයෙන් බලපාන වායුව:', opts: ['කාබන් ඩයොක්සයිඩ් (CO₂) හා මීතේන්', 'නයිට්‍රජන්', 'ඔක්සිජන්', 'හීලියම්'], ans: 0 },
    { q: '6. [11 ශ්‍රේණිය O/L ICT] OSI ජාල ආකෘතියේ ස්ථර (Layers) ගණන කීයද?', opts: ['7', '4', '5', '6'], ans: 0 },
    { q: '7. [11 ශ්‍රේණිය O/L වාණිජ] විකුණුම් රු. 120,000 ක් සහ විකුණුම් පිරිවැය රු. 85,000 ක් නම් දළ ලාභය කීයද?', opts: ['රු. 35,000', 'රු. 45,000', 'රු. 205,000', 'රු. 25,000'], ans: 0 },
    { q: '8. [11 ශ්‍රේණිය O/L සිංහල] ගුත්තිල කාව්‍යය රචනා වූ ඓතිහාසික සාහිත්‍ය යුගය කුමක්ද?', opts: ['කෝට්ටේ යුගය', 'අනුරාධපුර යුගය', 'මහනුවර යුගය', 'සීතාවක යුගය'], ans: 0 },
    { q: "9. [Grade 11 O/L English] Reported speech: He said, 'I am busy.' -> He said that he ___ busy.", opts: ['was', 'is', 'will be', 'are'], ans: 0 },
    { q: '10. [11 ශ්‍රේණිය O/L පුරවැසි] පාරිභෝගික ආරක්ෂණයේදී භාණ්ඩයක නිෂ්පාදිත හා කල් ඉකුත් වීමේ දිනය පරීක්ෂා කිරීම:', opts: ['පාරිභෝගිකයාගේ වගකීමකි', 'අනවශ්‍ය දෙයකි', 'නීති විරෝධීය', 'විකුණුම්කරුට පමණක් අදාළය'], ans: 0 },
  ],
};
