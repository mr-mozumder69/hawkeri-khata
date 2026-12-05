// বাংলা + English strings, number & date formatting.

import { todayISO, addDays } from './calc.js';

export const D = {
  bn: {
    app_name: 'হকারি খাতা',
    app_tagline: 'প্রতিদিনের হিসাব, এক জায়গায়',
    nav_home: 'হোম', nav_issue: 'দেওয়া', nav_stock: 'স্টক', nav_hawkers: 'হকার', nav_reports: 'রিপোর্ট',

    today: 'আজ', yesterday: 'গতকাল',
    greet_morning: 'শুভ সকাল', greet_noon: 'শুভ দুপুর', greet_afternoon: 'শুভ বিকাল', greet_evening: 'শুভ সন্ধ্যা',

    today_sales: 'আজকের বিক্রি',
    stat_given: 'মাল দেওয়া', stat_collected: 'জমা', stat_total_due: 'মোট বাকি',
    trend_up: 'গতকালের চেয়ে {p}% বেশি', trend_down: 'গতকালের চেয়ে {p}% কম',
    qa_issue: 'মাল দেওয়া', qa_issue_sub: 'হকারকে পণ্য দিন',
    qa_settle: 'ফেরত ও হিসাব', qa_settle_sub: 'দিন শেষের হিসাব',
    pending_title: 'হিসাব বাকি', pending_sub: 'ফেরত এনে হিসাব সম্পন্ন করুন',
    settle_now: 'হিসাব করুন',
    settled_today_title: 'আজকের সম্পন্ন হিসাব',
    low_stock_title: 'স্টক কম', low_stock_sub: 'এই পণ্যগুলো দ্রুত শেষ হবে',
    only_left: 'মাত্র {n} পিস বাকি',
    pcs: '{n} পিস', items_n: '{n} পণ্য', count_n: '{n}টি',
    view_all: 'সব দেখুন',
    demo_banner_title: 'ডেমো ডেটা দেখছেন',
    demo_banner_text: 'নিজের হিসাব শুরু করতে সেটিংস থেকে ডেমো ডেটা মুছে ফেলুন।',
    demo_banner_btn: 'নতুন শুরু',
    welcome_title: 'স্বাগতম!',
    welcome_text: 'হিসাব শুরু করতে প্রথমে পণ্য ও হকার যোগ করুন, তারপর প্রতিদিন মাল দিন।',
    step_products: 'পণ্য যোগ করুন', step_hawkers: 'হকার যোগ করুন', step_issue: 'মাল দেওয়া শুরু করুন',
    all_settled: 'আজকের সব হিসাব সম্পন্ন', all_settled_sub: 'নতুন মাল দিতে “মাল দেওয়া” বাটনে চাপুন',

    issue_title: 'মাল দেওয়া', issue_edit_title: 'মাল সংশোধন',
    field_date: 'তারিখ', field_hawker: 'হকার',
    pick_hawker: 'হকার বেছে নিন', new_hawker: 'নতুন হকার',
    add_product: 'পণ্য যোগ করুন', search_product: 'পণ্য খুঁজুন…',
    no_products: 'কোনো পণ্য নেই', no_products_sub: 'আগে পণ্য যোগ করুন',
    stock_avail: 'স্টকে {n} পিস', price_per: 'প্রতি পিস', qty_label: 'পিস',
    total: 'মোট', save: 'সেভ করুন', update: 'আপডেট করুন', done: 'সম্পন্ন', cancel: 'বাতিল', close: 'বন্ধ করুন',
    err_pick_hawker: 'আগে একজন হকার বেছে নিন',
    err_add_item: 'অন্তত একটি পণ্য যোগ করুন',
    err_qty: '{name}: পিস সংখ্যা ঠিক নয়',
    err_stock: '{name}: স্টকে মাত্র {n} পিস আছে',
    err_price: '{name}: দাম ঠিক নয়',
    issue_saved: 'মাল দেওয়া হয়েছে', issue_updated: 'সংশোধন হয়েছে',
    no_items_yet: 'এখনো কোনো পণ্য যোগ করা হয়নি',
    delete_issue: 'এই মাল দেওয়া ডিলিট করুন',
    delete_issue_confirm: 'ডিলিট করলে পণ্যগুলো আবার স্টকে যোগ হবে।',

    hawker_new: 'নতুন হকার', hawker_edit: 'হকার এডিট',
    f_name: 'নাম', f_phone: 'ফোন নম্বর', f_address: 'ঠিকানা',
    err_name: 'নাম লিখুন', hawker_saved: 'হকার যোগ হয়েছে',
    delete_hawker: 'হকার ডিলিট করুন',
    delete_hawker_blocked: 'এই হকারের লেনদেন আছে, তাই ডিলিট করা যাবে না',

    product_new: 'নতুন পণ্য', product_edit: 'পণ্য এডিট',
    f_product_name: 'পণ্যের নাম', f_category: 'ক্যাটাগরি',
    f_cost: 'ক্রয়মূল্য (প্রতি পিস)', f_sell: 'বিক্রয়মূল্য (প্রতি পিস)',
    f_min_stock: 'কম স্টক সতর্কতা', f_min_stock_hint: 'স্টক এই সংখ্যার নিচে নামলে সতর্কতা দেখাবে',
    f_init_stock: 'শুরুর স্টক (পিস)', quick_add_prod: 'দ্রুত পণ্য যোগ করুন',
    err_product_name: 'পণ্যের নাম লিখুন', product_saved: 'পণ্য যোগ হয়েছে',
    delete_product: 'পণ্য ডিলিট করুন',
    delete_product_blocked: 'এই পণ্য হিসাবে ব্যবহৃত হয়েছে, তাই ডিলিট করা যাবে না',
    margin: 'প্রতি পিসে লাভ',
    cat_hoodie: 'হুডি', cat_sweat_shirt: 'সুইট শার্ট', cat_zipper: 'জিপার সুইট শার্ট', cat_mart: 'মার্ট',
    cat_panjabi: 'পাঞ্জাবি', cat_tshirt: 'টি-শার্ট', cat_pant: 'প্যান্ট', cat_cap: 'ক্যাপ ও মাফলার', cat_other: 'অন্যান্য',

    settle_list_title: 'ফেরত ও হিসাব', settle_title: 'দিন শেষের হিসাব',
    pending_none: 'কোনো হিসাব বাকি নেই', pending_none_sub: 'সব হকারের হিসাব সম্পন্ন হয়েছে',
    col_given: 'দেওয়া', col_return: 'ফেরত', col_sold: 'বিক্রি', col_in_hand: 'কাছে আছে',
    hawker_products: 'পণ্যের হিসাব', pcs_in_hand: '{n} পিস কাছে আছে', total_pcs_in_hand: 'হকারের কাছে মোট',
    daily_sale: 'আজকের বিক্রি (+ / −)', remaining_pcs: 'থাকবে: {n} পিস', save_sale: 'বিক্রি সেভ করুন',
    sale_saved: 'বিক্রি হিসাব সেভ হয়েছে', err_sale_empty: 'অন্তত ১টি পণ্যের বিক্রি দিন',
    err_sale_max: '{name} সর্বোচ্চ {n} পিস আছে',
    all_sold: 'সব বিক্রি', all_return: 'সব ফেরত',
    sales_amount: 'বিক্রির টাকা', van_fare: 'ভ্যান ভাড়া', other_expense: 'অন্য খরচ',
    today_receivable: 'আজকের পাওনা', prev_due: 'আগের বাকি', total_receivable: 'মোট পাওনা',
    paid: 'জমা', due_left: 'বাকি থাকবে', advance_left: 'অগ্রিম থাকবে', full: 'পুরো',
    pay_full: 'পুরো জমা', pay_part: 'আংশিক', pay_due: 'বাকি',
    next_hawker: 'পরবর্তী হকার', issue_another: 'সেভ ও আরেকজন',
    draft_found: 'আগের অসমাপ্ত খসড়া ফিরে এসেছে', draft_discard: 'বাতিল', undo: 'ফিরিয়ে আনুন', undone: 'আগের অবস্থায় ফিরিয়ে আনা হয়েছে',
    f_note: 'নোট (ঐচ্ছিক)',
    save_settlement: 'হিসাব সেভ করুন', settlement_saved: 'হিসাব সম্পন্ন হয়েছে',
    err_return: '{name}: ফেরত পিস ০ থেকে {n}-এর মধ্যে হতে হবে',
    err_amount: 'টাকার পরিমাণ সঠিক নয়',
    given_summary: '{n} পিস দেওয়া · {m} পণ্য',
    overpaid_warn: 'জমা মোট পাওনার চেয়ে বেশি — অগ্রিম হিসেবে থাকবে',
    pending_list_sub: 'যে হকারের মাল ফেরত এসেছে, তার হিসাব সম্পন্ন করুন',

    receipt_title: 'হিসাব রশিদ', settled_ok: 'হিসাব সম্পন্ন!', settled_ok_sub: 'হিসাব সফলভাবে সেভ হয়েছে',
    send_hawker: 'হকারকে পাঠান', view_ledger: 'লেজার দেখুন', back_home: 'হোমে ফিরুন', edit_settlement: 'সংশোধন করুন',
    no_due: 'কোনো বাকি নেই',

    stock_title: 'স্টক', tab_current: 'বর্তমান স্টক', tab_purchases: 'কেনার খাতা',
    total_products: 'মোট পণ্য', stock_value: 'স্টকের মূল্য', low_stock_count: 'কম স্টক',
    new_product: 'নতুন পণ্য', stock_in: 'স্টক ইন', search_products: 'পণ্য খুঁজুন…',
    stock_ok: 'ঠিক আছে', stock_low: 'কম', stock_out: 'শেষ',
    st_bought: 'কেনা', st_given: 'দেওয়া', st_returned: 'ফেরত', st_current: 'গুদামে',
    st_hawkers: 'হকারের কাছে', st_total: 'মোট স্টক',
    f_supplier: 'সাপ্লায়ার', f_transport: 'গাড়ি ভাড়া', f_unit_cost: 'প্রতি পিসের দাম',
    total_cost: 'মোট খরচ', save_stock_in: 'স্টক ইন সেভ করুন', stock_in_saved: 'স্টক ইন হয়েছে',
    update_cost_label: 'পণ্যের ক্রয়মূল্য আপডেট করুন',
    delete_purchase: 'কেনা ডিলিট করুন', no_purchases: 'এখনো কোনো কেনা নেই',
    stock_in_title: 'স্টক ইন (মাল কেনা)', stock_in_edit: 'কেনা সংশোধন',
    err_qty_positive: 'পিস সংখ্যা ০-এর বেশি হতে হবে', err_pick_product: 'পণ্য বেছে নিন',
    no_product_match: 'কোনো পণ্য পাওয়া যায়নি',

    hawkers_title: 'হকার', search_hawkers: 'হকার খুঁজুন…', total_hawkers: 'মোট হকার',
    cleared: 'পরিষ্কার', advance: 'অগ্রিম',
    ledger: 'লেজার', record_payment: 'জমা নিন', give_goods: 'মাল দিন', no_ledger: 'এখনো কোনো লেনদেন নেই',
    payment_title: 'জমা যোগ করুন', payment_edit: 'জমা সংশোধন', f_amount: 'টাকার পরিমাণ',
    payment_saved: 'জমা যোগ হয়েছে', delete_payment: 'জমা ডিলিট করুন',
    lg_debit: 'পাওনা', lg_credit: 'জমা', lg_balance: 'বাকি',
    lg_pending: 'মাল দেওয়া হয়েছে · হিসাব বাকি', lg_settlement: 'দিন শেষের হিসাব', lg_payment: 'জমা',
    no_hawkers: 'কোনো হকার নেই', no_hawkers_sub: 'নতুন হকার যোগ করে শুরু করুন',
    call: 'কল করুন', due_label: 'মোট বাকি', no_phone: 'ফোন নেই',
    ledger_sub: 'নতুন লেনদেন আগে দেখানো হচ্ছে',

    reports_title: 'রিপোর্ট', p_today: 'আজ', p_week: 'এই সপ্তাহ', p_month: 'এই মাস', p_all: 'সব',
    kpi_sales: 'বিক্রি', kpi_profit: 'লাভ', kpi_collected: 'জমা', kpi_expense: 'খরচ',
    chart_7days: 'গত ৭ দিনের বিক্রি', top_hawkers: 'সেরা হকার', product_perf: 'পণ্যের পারফরম্যান্স',
    tab_hawkers: 'হকার', tab_products: 'পণ্য',
    col_sold_qty: 'বিক্রি পিস', col_return_rate: 'ফেরত হার',
    export_excel: 'Excel', export_pdf: 'প্রিন্ট / PDF', share_wa: 'WhatsApp',
    no_report: 'এই সময়ে কোনো হিসাব নেই', no_report_sub: 'অন্য সময় বেছে নিন',
    profit_note: 'লাভ = বিক্রি − ক্রয়মূল্য − খরচ',
    sales_count: '{n}টি হিসাব', from_to: '{from} – {to}',
    export_done: 'ফাইল ডাউনলোড হয়েছে',
    weekday_sat: 'শনি', weekday_sun: 'রবি', weekday_mon: 'সোম', weekday_tue: 'মঙ্গল', weekday_wed: 'বুধ', weekday_thu: 'বৃহঃ', weekday_fri: 'শুক্র',

    settings_title: 'সেটিংস', language: 'ভাষা', theme: 'থিম',
    theme_light: 'লাইট', theme_dark: 'ডার্ক', theme_system: 'সিস্টেম',
    pin_lock: 'পিন লক', pin_on: 'পিন চালু করুন', pin_off: 'পিন বন্ধ করুন', pin_enabled: 'পিন চালু আছে', pin_disabled: 'পিন বন্ধ আছে',
    pin_new: 'নতুন পিন দিন (৪ সংখ্যা)', pin_confirm: 'পিন আবার লিখুন', pin_enter: 'পিন লিখুন',
    pin_current: 'বর্তমান পিন',
    pin_wrong: 'ভুল পিন, আবার চেষ্টা করুন', pin_mismatch: 'পিন মেলেনি', pin_forgot: 'পিন ভুলে গেছেন?',
    pin_forgot_warn: 'পিন রিসেট করলে সব ডেটা মুছে যাবে', unlock: 'আনলক করুন',
    pin_saved: 'পিন সেভ হয়েছে', pin_removed: 'পিন বন্ধ করা হয়েছে', pin_short: 'পিন ৪ সংখ্যার হতে হবে',
    backup: 'ব্যাকআপ ও রিস্টোর', backup_export: 'ব্যাকআপ ডাউনলোড', backup_import: 'ব্যাকআপ রিস্টোর',
    backup_hint: 'ফাইলটি ফোনে বা Google Drive-এ নিরাপদে রাখুন',
    import_confirm_title: 'ডেটা রিস্টোর করবেন?',
    import_confirm_text: 'বর্তমান সব হিসাব মুছে ব্যাকআপের ডেটা বসবে।',
    import_done: 'রিস্টোর সম্পন্ন হয়েছে', import_invalid: 'ফাইলটি সঠিক ব্যাকআপ নয়', backup_done: 'ব্যাকআপ ডাউনলোড হয়েছে',
    data_section: 'ডেটা', load_demo: 'ডেমো ডেটা লোড করুন',
    load_demo_confirm: 'বর্তমান ডেটা মুছে ডেমো ডেটা বসবে।',
    clear_data: 'সব ডেটা মুছুন', clear_confirm_title: 'সব ডেটা মুছে ফেলবেন?',
    clear_confirm_text: 'সব পণ্য, হকার ও হিসাব মুছে যাবে। এটি ফিরিয়ে আনা যাবে না।',
    data_cleared: 'সব ডেটা মুছে ফেলা হয়েছে', demo_loaded: 'ডেমো ডেটা লোড হয়েছে',
    install_app: 'অ্যাপ ইনস্টল করুন',
    install_hint: 'ব্রাউজারের মেনু থেকে “Add to Home Screen” বা “Install app” বেছে নিন',
    about: 'অ্যাপ সম্পর্কে', version: 'সংস্করণ', offline_ready: 'ইন্টারনেট ছাড়াই চলে',
    drive_backup: 'Google Drive অটো ব্যাকআপ', coming_soon: 'শীঘ্রই আসছে',
    cloud_sync: 'অটো লাইভ সিংক (২–৩টি ফোন)', sync_hint: 'সব ফোনে একই সিংক লিংক ও কোড দিলে অফলাইন/অনলাইন অটো সিংক হবে।',
    sync_setup: 'সিংক চালু করুন', sync_now: 'এখনই সিংক', sync_off: 'সিংক বন্ধ করুন',
    sync_url: 'Firebase Realtime DB লিংক', sync_key: 'দোকানের সিংক কোড (সব ফোনে এক)',
    sync_url_ph: 'https://your-project-default-rtdb.firebaseio.com', sync_key_ph: 'যেমন: monir-khata-2026',
    sync_on: 'সিংক চালু', sync_syncing: 'সিংক হচ্ছে...', sync_offline: 'অফলাইন (অপেক্ষায়)',
    sync_err: 'সিংক এরর', sync_disabled: 'বন্ধ আছে', sync_saved: 'লাইভ সিংক চালু হয়েছে',
    sync_disconnected: 'সিংক বন্ধ করা হয়েছে', sync_done: 'সিংক সম্পন্ন হয়েছে',
    sync_invalid: 'শুধু সঠিক Firebase URL (*.firebaseio.com / *.firebasedatabase.app) এবং সিংক কোড দিন',
    sync_confirm_title: 'সিংক চালু করবেন?',
    sync_replace_title: 'ক্লাউডের ডেটা দিয়ে বদল দেবেন?',
    sync_replace_text: 'এই ফোনে {n}টি এন্ট্রি আছে যা ক্লাউডে নেই। ক্লাউডের ডেটা দিয়ে বদলে দিলে সেগুলো মুছে যাবে। ({detail})',
    sync_replace_yes: 'বদল দিন',
    sync_replace_no: 'বাতিল',
    sync_confirm_text: 'এই ফোনে আগে থেকেই হিসাব আছে—সিংক চালু করলে ক্লাউডের ডেটার সাথে মার্জ হবে। নিরাপত্তার জন্য আগে ব্যাকআপ ডাউনলোড করে নিন।',
    sync_guide: 'নিরাপদ Firebase সেটআপ: ১) console.firebase.google.com-এ প্রজেক্ট ও Realtime Database তৈরি করুন → ২) Rules ট্যাবে {"rules":{"hawkeri-khata":{"$key":{".read":true,".write":true}}}} প্রকাশ করুন (কোনো মেয়াদ নেই) → ৩) সিংক কোড হলো আপনার একমাত্র পাসওয়ার্ড—যারা লিংক ও কোড পেয়ে থাকেন তারা ডেটা পড়ে ও পরিবর্তন করতে পারবেন (এনক্রিপশন নেই), তাই কোড দীর্ঘ (১২+ অক্ষর, শুধু অক্ষর/ডিজিট/-/_), অনুমান করা কঠিন হতে হবে → ৪) সপ্তাহে একবার ব্যাকআপ ডাউনলোড করে রাখুন।',
    share: 'শেয়ার',
    quick_tag: 'দ্রুত', full_settle_tag: 'পূর্ণ হিসাব',
    more_options: 'আরও (নোট / খরচ)', more_btn: 'আরও…',
    hawker_holds: 'কাছে আছে {n} পিস', stock_warn_give: 'গুদামে {g}, দিচ্ছেন {n}',
    date_not_today: 'সতর্কতা: তারিখ আজকের নয়',
    half_sold: 'অর্ধেক', confirm_all_return: 'সব ফেরত — বিক্রি ৳০, ঠিক তো?',
    storage_local: 'ডেটা এই ডিভাইসেই সংরক্ষিত থাকে',
    storage_idb: 'ডেটাবেস: IndexedDB', storage_local_ls: 'ডেটাবেস: localStorage', storage_memory: 'ডেটাবেস: মেমোরি (সাময়িক)',

    confirm_delete: 'ডিলিট করবেন?', delete: 'ডিলিট', edit: 'এডিট', yes: 'হ্যাঁ', no: 'না', ok: 'ঠিক আছে',
    no_data: 'কোনো তথ্য নেই', optional: 'ঐচ্ছিক', saved: 'সেভ হয়েছে', deleted: 'ডিলিট হয়েছে',
    error: 'কিছু সমস্যা হয়েছে', loading: 'লোড হচ্ছে…', not_found: 'তথ্য পাওয়া যায়নি', go_back: 'ফিরে যান',
    print_header: 'হকারি খাতা — রিপোর্ট', generated_at: 'তৈরির সময়',
    per_piece: 'প্রতি পিস', piece: 'পিস',
  },

  en: {
    app_name: 'Hawkeri Khata',
    app_tagline: 'Daily accounts, in one place',
    nav_home: 'Home', nav_issue: 'Issue', nav_stock: 'Stock', nav_hawkers: 'Hawkers', nav_reports: 'Reports',

    today: 'Today', yesterday: 'Yesterday',
    greet_morning: 'Good morning', greet_noon: 'Good noon', greet_afternoon: 'Good afternoon', greet_evening: 'Good evening',

    today_sales: "Today's sales",
    stat_given: 'Goods issued', stat_collected: 'Collected', stat_total_due: 'Total due',
    trend_up: '{p}% more than yesterday', trend_down: '{p}% less than yesterday',
    qa_issue: 'Issue goods', qa_issue_sub: 'Hand over stock',
    qa_settle: 'Settle', qa_settle_sub: 'End-of-day account',
    pending_title: 'Pending settlement', pending_sub: 'Enter returns and close the day',
    settle_now: 'Settle',
    settled_today_title: "Today's settlements",
    low_stock_title: 'Low stock', low_stock_sub: 'These products are running out',
    only_left: 'Only {n} pcs left',
    pcs: '{n} pcs', items_n: '{n} products', count_n: '{n}',
    view_all: 'View all',
    demo_banner_title: 'You are viewing demo data',
    demo_banner_text: 'To start your own accounts, clear the demo data from Settings.',
    demo_banner_btn: 'Start fresh',
    welcome_title: 'Welcome!',
    welcome_text: 'Add products and hawkers first, then start issuing goods every day.',
    step_products: 'Add products', step_hawkers: 'Add hawkers', step_issue: 'Start issuing goods',
    all_settled: 'All settled for today', all_settled_sub: 'Tap “Issue goods” to hand out new stock',

    issue_title: 'Issue goods', issue_edit_title: 'Edit issue',
    field_date: 'Date', field_hawker: 'Hawker',
    pick_hawker: 'Select a hawker', new_hawker: 'New hawker',
    add_product: 'Add product', search_product: 'Search products…',
    no_products: 'No products yet', no_products_sub: 'Add a product first',
    stock_avail: '{n} pcs in stock', price_per: 'per pc', qty_label: 'pcs',
    total: 'Total', save: 'Save', update: 'Update', done: 'Done', cancel: 'Cancel', close: 'Close',
    err_pick_hawker: 'Please select a hawker first',
    err_add_item: 'Add at least one product',
    err_qty: '{name}: invalid quantity',
    err_stock: '{name}: only {n} pcs in stock',
    err_price: '{name}: invalid price',
    issue_saved: 'Goods issued', issue_updated: 'Issue updated',
    no_items_yet: 'No products added yet',
    delete_issue: 'Delete this issue',
    delete_issue_confirm: 'Deleting will return the items to stock.',

    hawker_new: 'New hawker', hawker_edit: 'Edit hawker',
    f_name: 'Name', f_phone: 'Phone number', f_address: 'Address',
    err_name: 'Please enter a name', hawker_saved: 'Hawker saved',
    delete_hawker: 'Delete hawker',
    delete_hawker_blocked: 'This hawker has transactions, so it cannot be deleted',

    product_new: 'New product', product_edit: 'Edit product',
    f_product_name: 'Product name', f_category: 'Category',
    f_cost: 'Cost price (per pc)', f_sell: 'Selling price (per pc)',
    f_min_stock: 'Low-stock alert', f_min_stock_hint: 'Warn when stock falls to this number',
    f_init_stock: 'Opening stock (pcs)', quick_add_prod: 'Quick add product',
    err_product_name: 'Please enter a product name', product_saved: 'Product saved',
    delete_product: 'Delete product',
    delete_product_blocked: 'This product is used in records, so it cannot be deleted',
    margin: 'Profit per pc',
    cat_hoodie: 'Hoodie', cat_sweat_shirt: 'Sweat Shirt', cat_zipper: 'Zipper Sweat Shirt', cat_mart: 'Mart',
    cat_panjabi: 'Panjabi', cat_tshirt: 'T-Shirt', cat_pant: 'Pant', cat_cap: 'Cap & Muffler', cat_other: 'Other',

    settle_list_title: 'Return & settle', settle_title: 'End-of-day settlement',
    pending_none: 'Nothing pending', pending_none_sub: 'All hawkers are settled',
    col_given: 'Given', col_return: 'Return', col_sold: 'Sold', col_in_hand: 'In hand',
    hawker_products: 'Product account', pcs_in_hand: '{n} pcs in hand', total_pcs_in_hand: 'Total with hawker',
    daily_sale: 'Today’s sale (+ / −)', remaining_pcs: 'Left: {n} pcs', save_sale: 'Save sale',
    sale_saved: 'Sale saved', err_sale_empty: 'Enter sold quantity for at least 1 item',
    err_sale_max: 'Max {n} pcs available for {name}',
    all_sold: 'All sold', all_return: 'All returned',
    sales_amount: 'Sales amount', van_fare: 'Van fare', other_expense: 'Other expense',
    today_receivable: "Today's receivable", prev_due: 'Previous due', total_receivable: 'Total receivable',
    paid: 'Paid', due_left: 'Due left', advance_left: 'Advance left', full: 'Full',
    pay_full: 'Full paid', pay_part: 'Partial', pay_due: 'On due',
    next_hawker: 'Next hawker', issue_another: 'Save & another',
    draft_found: 'Restored unfinished draft', draft_discard: 'Discard', undo: 'Undo', undone: 'Undone',
    f_note: 'Note (optional)',
    save_settlement: 'Save settlement', settlement_saved: 'Settlement saved',
    err_return: '{name}: return must be between 0 and {n}',
    err_amount: 'Invalid amount',
    given_summary: '{n} pcs given · {m} products',
    overpaid_warn: 'Paid more than the total — it will be kept as advance',
    pending_list_sub: 'Settle the hawkers whose goods have come back',

    receipt_title: 'Settlement receipt', settled_ok: 'Settled!', settled_ok_sub: 'The settlement has been saved',
    send_hawker: 'Send to hawker', view_ledger: 'View ledger', back_home: 'Back to home', edit_settlement: 'Edit',
    no_due: 'No due',

    stock_title: 'Stock', tab_current: 'Current stock', tab_purchases: 'Purchases',
    total_products: 'Products', stock_value: 'Stock value', low_stock_count: 'Low stock',
    new_product: 'New product', stock_in: 'Stock in', search_products: 'Search products…',
    stock_ok: 'OK', stock_low: 'Low', stock_out: 'Out',
    st_bought: 'Bought', st_given: 'Given', st_returned: 'Returned', st_current: 'Godown',
    st_hawkers: 'With hawkers', st_total: 'Total stock',
    f_supplier: 'Supplier', f_transport: 'Transport cost', f_unit_cost: 'Cost per pc',
    total_cost: 'Total cost', save_stock_in: 'Save stock in', stock_in_saved: 'Stock added',
    update_cost_label: 'Update the product cost price',
    delete_purchase: 'Delete purchase', no_purchases: 'No purchases yet',
    stock_in_title: 'Stock in (purchase)', stock_in_edit: 'Edit purchase',
    err_qty_positive: 'Quantity must be more than 0', err_pick_product: 'Select a product',
    no_product_match: 'No products found',

    hawkers_title: 'Hawkers', search_hawkers: 'Search hawkers…', total_hawkers: 'Hawkers',
    cleared: 'Cleared', advance: 'Advance',
    ledger: 'Ledger', record_payment: 'Take payment', give_goods: 'Issue goods', no_ledger: 'No transactions yet',
    payment_title: 'Add payment', payment_edit: 'Edit payment', f_amount: 'Amount',
    payment_saved: 'Payment saved', delete_payment: 'Delete payment',
    lg_debit: 'Receivable', lg_credit: 'Paid', lg_balance: 'Due',
    lg_pending: 'Goods issued · settlement pending', lg_settlement: 'End-of-day settlement', lg_payment: 'Payment',
    no_hawkers: 'No hawkers yet', no_hawkers_sub: 'Add a hawker to get started',
    call: 'Call', due_label: 'Total due', no_phone: 'No phone number',
    ledger_sub: 'Newest transactions first',

    reports_title: 'Reports', p_today: 'Today', p_week: 'This week', p_month: 'This month', p_all: 'All',
    kpi_sales: 'Sales', kpi_profit: 'Profit', kpi_collected: 'Collected', kpi_expense: 'Expenses',
    chart_7days: 'Sales, last 7 days', top_hawkers: 'Top hawkers', product_perf: 'Product performance',
    tab_hawkers: 'Hawkers', tab_products: 'Products',
    col_sold_qty: 'Sold pcs', col_return_rate: 'Return rate',
    export_excel: 'Excel', export_pdf: 'Print / PDF', share_wa: 'WhatsApp',
    no_report: 'No records in this period', no_report_sub: 'Choose another period',
    profit_note: 'Profit = sales − cost − expenses',
    sales_count: '{n} settlements', from_to: '{from} – {to}',
    export_done: 'File downloaded',
    weekday_sat: 'Sat', weekday_sun: 'Sun', weekday_mon: 'Mon', weekday_tue: 'Tue', weekday_wed: 'Wed', weekday_thu: 'Thu', weekday_fri: 'Fri',

    settings_title: 'Settings', language: 'Language', theme: 'Theme',
    theme_light: 'Light', theme_dark: 'Dark', theme_system: 'System',
    pin_lock: 'PIN lock', pin_on: 'Turn on PIN', pin_off: 'Turn off PIN', pin_enabled: 'PIN is on', pin_disabled: 'PIN is off',
    pin_new: 'New PIN (4 digits)', pin_confirm: 'Enter the PIN again', pin_enter: 'Enter PIN',
    pin_current: 'Current PIN',
    pin_wrong: 'Wrong PIN, try again', pin_mismatch: 'PINs do not match', pin_forgot: 'Forgot PIN?',
    pin_forgot_warn: 'Resetting the PIN will erase all data', unlock: 'Unlock',
    pin_saved: 'PIN saved', pin_removed: 'PIN turned off', pin_short: 'PIN must be 4 digits',
    backup: 'Backup & restore', backup_export: 'Download backup', backup_import: 'Restore backup',
    backup_hint: 'Keep the file safe on your phone or Google Drive',
    import_confirm_title: 'Restore data?',
    import_confirm_text: 'All current records will be replaced with the backup.',
    import_done: 'Restore complete', import_invalid: 'This file is not a valid backup', backup_done: 'Backup downloaded',
    data_section: 'Data', load_demo: 'Load demo data',
    load_demo_confirm: 'Current data will be replaced with demo data.',
    clear_data: 'Erase all data', clear_confirm_title: 'Erase everything?',
    clear_confirm_text: 'All products, hawkers and records will be deleted. This cannot be undone.',
    data_cleared: 'All data erased', demo_loaded: 'Demo data loaded',
    install_app: 'Install app',
    install_hint: 'Choose “Add to Home Screen” or “Install app” from the browser menu',
    about: 'About', version: 'Version', offline_ready: 'Works without internet',
    drive_backup: 'Google Drive auto backup', coming_soon: 'Coming soon',
    cloud_sync: 'Auto Live Sync (2–3 phones)', sync_hint: 'Use the same sync URL & code on all phones for offline-first auto sync.',
    sync_setup: 'Enable Sync', sync_now: 'Sync now', sync_off: 'Disconnect',
    sync_url: 'Firebase Realtime DB URL', sync_key: 'Shop Sync Code (same on all phones)',
    sync_url_ph: 'https://your-project-default-rtdb.firebaseio.com', sync_key_ph: 'e.g. monir-khata-2026',
    sync_on: 'Connected', sync_syncing: 'Syncing...', sync_offline: 'Offline (queued)',
    sync_err: 'Sync error', sync_disabled: 'Off', sync_saved: 'Live sync connected',
    sync_disconnected: 'Sync disconnected', sync_done: 'Sync complete',
    sync_invalid: 'Enter a valid Firebase URL (*.firebaseio.com / *.firebasedatabase.app) and sync code',
    sync_confirm_title: 'Connect live sync?',
    sync_replace_title: 'Replace with cloud data?',
    sync_replace_text: 'This phone has {n} entries not in the cloud. Replacing will delete them. ({detail})',
    sync_replace_yes: 'Replace',
    sync_replace_no: 'Cancel',
    sync_confirm_text: 'This phone already has local data—connecting will merge with cloud data. Download a backup first to stay safe.',
    sync_guide: 'Secure Firebase setup: 1) Create a Realtime Database at console.firebase.google.com → 2) Set Rules to {"rules":{"hawkeri-khata":{"$key":{".read":true,".write":true}}}} (no expiry) → 3) The sync code is your only password—anyone with the link + code can read and change all data (no encryption), so use a long random code (12+ chars, letters/digits/-/_ only) → 4) Download a weekly backup.',
    share: 'Share',
    quick_tag: 'Quick', full_settle_tag: 'Full settle',
    more_options: 'More (note / expense)', more_btn: 'More…',
    hawker_holds: 'Holds {n} pcs', stock_warn_give: 'Godown {g}, giving {n}',
    date_not_today: 'Note: date is not today',
    half_sold: 'Half', confirm_all_return: 'All returned — sales ৳0, confirm?',
    storage_local: 'Data stays on this device',
    storage_idb: 'Database: IndexedDB', storage_local_ls: 'Database: localStorage', storage_memory: 'Database: memory (temporary)',

    confirm_delete: 'Delete?', delete: 'Delete', edit: 'Edit', yes: 'Yes', no: 'No', ok: 'OK',
    no_data: 'No data', optional: 'optional', saved: 'Saved', deleted: 'Deleted',
    error: 'Something went wrong', loading: 'Loading…', not_found: 'Not found', go_back: 'Go back',
    print_header: 'Hawkeri Khata — Report', generated_at: 'Generated at',
    per_piece: 'per pc', piece: 'pcs',
  },
};

export const CATEGORIES = ['hoodie', 'sweat_shirt', 'zipper', 'mart', 'panjabi', 'tshirt', 'pant', 'cap', 'other'];

let lang = 'bn';

export function setLang(l) {
  lang = l === 'en' ? 'en' : 'bn';
  document.documentElement.lang = lang;
}
export const getLang = () => lang;

export function t(key, vars) {
  let s = D[lang][key] ?? D.bn[key] ?? key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

/** Name of a record in the current language (demo data carries both). */
export const pick = (rec, field = 'name') => (lang === 'en' && rec[field + '_en']) || rec[field] || '';

export const categoryName = (key) => t('cat_' + (key || 'other'));

/* ------------------------------------------------------------- numbers */

const BN = '০১২৩৪৫৬৭৮৯';
const EN = '0123456789';

export const toBn = (s) => String(s).replace(/[0-9]/g, (d) => BN[+d]);
export const toAscii = (s) => String(s).replace(/[০-৯]/g, (d) => EN[BN.indexOf(d)]);

/** Parse what the user typed — accepts বাংলা or English digits, commas, ৳, spaces. */
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const s = toAscii(String(v ?? '')).replace(/[−–]/g, '-').replace(/,/g, '').replace(/[^\d.\-]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

export function fmt(n) {
  const v = Number(n) || 0;
  const whole = Math.abs(v - Math.round(v)) < 0.005;
  return new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', {
    maximumFractionDigits: whole ? 0 : 2,
    minimumFractionDigits: 0,
  }).format(v);
}
export const num = fmt;

export function money(n) {
  const v = Number(n) || 0;
  return (v < 0 ? '−' : '') + '৳' + fmt(Math.abs(v));
}

/** Short money label for charts: ১২.৩হা / ১.৫লা (bn) or 12.3k / 1.5M (en). */
export function compact(n) {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  const one = (x) => new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 1 }).format(x);
  if (lang === 'bn') {
    if (a >= 10000000) return one(v / 10000000) + 'কো';
    if (a >= 100000) return one(v / 100000) + 'লা';
    if (a >= 1000) return one(v / 1000) + 'হা';
    return fmt(v);
  }
  if (a >= 1e6) return one(v / 1e6) + 'M';
  if (a >= 1e3) return one(v / 1e3) + 'k';
  return fmt(v);
}

/** Digits for an input field in the current language (e.g. 250 → ২৫০). */
export const digits = (n) => (lang === 'bn' ? toBn(n) : String(n));

/* --------------------------------------------------------------- dates */

function localDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function fmtDate(iso, style = 'medium') {
  if (!iso) return '';
  const locale = lang === 'bn' ? 'bn-BD' : 'en-GB';
  const opts =
    style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : style === 'medium' ? { day: 'numeric', month: 'long', year: 'numeric' }
    : { day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(locale, opts).format(localDate(iso));
}

export function relDay(iso) {
  const today = todayISO();
  if (iso === today) return t('today');
  if (iso === addDays(today, -1)) return t('yesterday');
  return fmtDate(iso, 'short');
}

const WEEKDAYS = ['weekday_sun', 'weekday_mon', 'weekday_tue', 'weekday_wed', 'weekday_thu', 'weekday_fri', 'weekday_sat'];
export const weekdayShort = (iso) => t(WEEKDAYS[localDate(iso).getDay()]);

export function greeting(d = new Date()) {
  const h = d.getHours();
  return t(h < 12 ? 'greet_morning' : h < 16 ? 'greet_noon' : h < 18 ? 'greet_afternoon' : 'greet_evening');
}

export function fmtDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  }).format(d);
}
