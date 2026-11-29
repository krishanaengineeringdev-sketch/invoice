import pkg from '../../package.json';

export const IMPORTANT_NOTICE_STORAGE_KEY = 'ke-important-guide-dismissed';
export const APP_VERSION = pkg?.version || '1.0.0';
export const LAST_UPDATED = '2026-11-29';

export const IMPORTANT_RULES = [
  {
    id: 'offline-clear',
    text: "Don't clear browser or app data while offline changes are pending sync.",
  },
  {
    id: 'buyer-edit-history',
    text: 'Editing a buyer later does not change already-saved invoices.',
  },
  {
    id: 'no-restore-delete',
    text: 'Deleted records cannot be restored. Check the confirmation dialog carefully.',
  },
  {
    id: 'check-pos',
    text: 'Check Place of Supply before saving: other-state buyers (e.g. Kerala) get IGST automatically.',
  },
  {
    id: 'invoice-sequence',
    text: "Don't change the invoice number sequence manually.",
  },
  {
    id: 'ca-verify',
    text: 'GST calculations should be verified with your CA. This app is a tool, not tax advice.',
  },
  {
    id: 'monthly-backup',
    text: 'Take a monthly backup (Tally export or PDF).',
  },
  {
    id: 'password-safety',
    text: "Don't share the login password.",
  },
  {
    id: 'demo-data',
    text: 'Delete the demo data (sample materials, buyers, invoices) before real use.',
  },
];

export const GUIDE_SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    tamil: 'தொடக்கம் — மொபைல் ஆப் சேர்த்தல், உள்நுழைவு மற்றும் தீம் மாற்றம்',
    icon: 'Rocket',
    steps: [
      'On Android Chrome, tap the three-dot menu and select "Add to Home screen" or "Install app".',
      'On iPhone Safari, tap the Share icon at the bottom and choose "Add to Home Screen".',
      'Sign in with your Krishna Engineering email and password on the login screen.',
      'Use the Sun / Moon button in the top bar (or Appearance in the mobile menu) to switch Light, Dark, or System mode.',
    ],
  },
  {
    id: 'invoices',
    title: 'Invoices',
    tamil: 'ஜிஎஸ்டி பில் தயாரித்தல், நகல், பகிர்தல் மற்றும் வரி வகைகள்',
    icon: 'FileText',
    steps: [
      'Click "Create Invoice" from the Dashboard or Invoices page, pick a buyer, and add line items.',
      'Use Edit to fix mistakes or Duplicate to copy buyer and item details into a new sequential invoice.',
      'Click Delete carefully after reviewing the confirmation prompt (also remove multiple test entries one by one before live use).',
      'Open Invoice Preview to download or print A4 PDFs and switch copy labels (Original, Duplicate Copy, Triplicate Copy).',
      'Share the actual PDF file directly via WhatsApp or Email using the Preview or row action buttons.',
      'Place of Supply chooses CGST + SGST for Tamil Nadu (33) or IGST for other states like Kerala (32).',
    ],
  },
  {
    id: 'quotations',
    title: 'Quotations',
    tamil: 'கொட்டேஷன் உருவாக்கல், பகிர்தல் மற்றும் பில் ஆக மாற்றுதல்',
    icon: 'ClipboardList',
    steps: [
      'Open Quotations and click "New Quotation" to create a pre-sale estimate with GST.',
      'Edit any existing quotation or download and share its PDF via WhatsApp or Email.',
      'Verify Place of Supply so intra-state and inter-state tax estimates match your delivery location.',
      'Click "Convert to Invoice" on a quotation to copy its buyer and items straight into a new GST invoice.',
    ],
  },
  {
    id: 'delivery-challans',
    title: 'Delivery Challans',
    tamil: 'டெலிவரி சலான், மொத்த அளவு, மதிப்பு மற்றும் பில் மாற்றம்',
    icon: 'Truck',
    steps: [
      'Open Challans and click "New Challan" to enter goods dispatch details.',
      'Enter the Total Quantity and type the manual "APPROXIMATE VALUE" text (you can edit the label if needed).',
      'Leave the amount blank if you want the total value row hidden on the printed challan.',
      'Use "To Invoice" on a challan when you are ready to bill those dispatched items as a GST invoice.',
    ],
  },
  {
    id: 'buyers',
    title: 'Buyers',
    tamil: 'வாடிக்கையாளர் விவரம், ஜிஎஸ்டி எண் மற்றும் மாநிலம் சேமித்தல்',
    icon: 'Users',
    steps: [
      'Open Buyers from the top bar and click "Add Buyer" to save a customer once.',
      'Enter the 15-character GSTIN if registered, or leave it blank for UNREGISTERED buyers.',
      'Search saved buyers anytime by name, GSTIN, or phone number, and edit details when needed.',
      'Type or pick a buyer in Invoice, Quotation, or Challan forms to auto-fill address, GSTIN, and state.',
    ],
  },
  {
    id: 'inventory',
    title: 'Inventory (Materials)',
    tamil: 'பொருட்கள் பட்டியல், எச்எஸ்என் கோட் மற்றும் விலை சேர்த்தல்',
    icon: 'Boxes',
    steps: [
      'Open Materials to add standard items with Name, HSN/SAC code, Default Rate, and Unit (Nos, KG, MTR, etc.).',
      'Keep item names and HSN codes consistent so they auto-fill cleanly in Invoices and Quotations.',
      'Edit prices anytime from the Materials page; existing saved invoices keep their original rates.',
      'Search quickly in the item picker while building an invoice instead of retyping descriptions.',
    ],
  },
  {
    id: 'settings',
    title: 'Settings & Company Profile',
    tamil: 'நிறுவன விவரம், ஜிஎஸ்டி எண், லோகோ மற்றும் வரி விகிதம்',
    icon: 'Settings',
    steps: [
      'Your company name, address, GSTIN, logo, signature, and GST rate come from the company profile.',
      'The supplier GSTIN state code (first 2 digits) is used automatically to decide CGST+SGST vs IGST.',
      'Display appearance (Light, Dark, or System) is saved on your device from the top bar toggle.',
      'Contact your administrator or support to update company GSTIN, logo, signature, or default GST rate.',
    ],
  },
  {
    id: 'offline-sync',
    title: 'Offline & Sync',
    tamil: 'இணையம் இல்லாத பயன்பாடு மற்றும் தரவு ஒத்திசைவு',
    icon: 'RefreshCw',
    steps: [
      'Active internet is needed to save invoices, quotations, buyers, and materials to the cloud database.',
      'Delivery Challans also keep a local browser cache so recent challan views stay available during brief drops.',
      'If data looks old across two devices, check your internet connection and tap Refresh on the page.',
      'Never clear browser storage or site data while a save is still in progress or offline.',
    ],
  },
  {
    id: 'backup-safety',
    title: 'Backup & Safety',
    tamil: 'மாதாந்திர காப்புப்பிரதி (Export) மற்றும் தரவு பாதுகாப்பு',
    icon: 'ShieldCheck',
    steps: [
      'Click "Export to Tally" on the Dashboard or Invoices page at the end of every month.',
      'Download PDF copies of important tax invoices and challans for your accounting records.',
      'Store monthly exports in two safe places, such as Google Drive and an office computer or external drive.',
      'Always log out on shared computers and never share your login password.',
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    tamil: 'சிக்கல்களும் தீர்வுகளும் — படம், பிடிஎஃப் மற்றும் உள்நுழைவு',
    icon: 'Wrench',
    steps: [
      'Images or logos not loading: check internet connection and hard-refresh the page (Ctrl + R).',
      'Data not updating across devices: verify both devices are online and reload the list page.',
      'PDF cut off or misaligned: open and print from Google Chrome with A4 paper, Margins set to None, and Scale 100%.',
      'Login problems: check Caps Lock on your password, or use "Forgot Password?" on the login screen.',
    ],
  },
  {
    id: 'support',
    title: 'Support',
    tamil: 'உதவி மற்றும் தொடர்பு விவரங்கள்',
    icon: 'PhoneCall',
    steps: [
      'Support Contact: [Edit Contact Name Here]',
      'Phone / WhatsApp: [+91 XXXXX XXXXX]',
      'Email: [support@yourcompany.com]',
      'Support Hours: Monday to Saturday, 9:30 AM – 6:30 PM IST.',
    ],
    isSupport: true,
  },
];
