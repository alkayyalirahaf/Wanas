const knownMessages = {
  'Invalid email or password.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
  'Invalid credentials.': 'بيانات تسجيل الدخول غير صحيحة.',
  'Please use the admin login page.': 'يرجى استخدام صفحة تسجيل دخول المسؤولين.',
  'Your account is not active.': 'حسابك غير نشط حالياً.',
  'Specialist profile not found.': 'لم يتم العثور على الملف المهني للمختص.',
  'Documents uploaded successfully.': 'تم رفع الوثائق بنجاح.',
  'Registration successful.': 'تم إنشاء الحساب بنجاح.',
  'Login successful.': 'تم تسجيل الدخول بنجاح.',
  'The given data was invalid.': 'يرجى مراجعة البيانات المدخلة والمحاولة مرة أخرى.',
}

const fieldNames = {
  name: 'الاسم',
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  'password confirmation': 'تأكيد كلمة المرور',
  role: 'نوع الحساب',
  specialty: 'التخصص',
  bio: 'النبذة المهنية',
  price: 'سعر الجلسة',
  city: 'المدينة',
  address: 'العنوان',
  id_card: 'بطاقة الهوية',
  license: 'الترخيص المهني',
}

export function getApiError(error) {
  const data = error.response?.data
  if (data?.errors) return Object.values(data.errors).flat().map(translateApiMessage).join(' ')
  return translateApiMessage(data?.message || error.message)
}

export function translateApiMessage(message) {
  if (!message || typeof message !== 'string') return 'تعذر إتمام الطلب. يرجى المحاولة مرة أخرى.'
  if (knownMessages[message]) return knownMessages[message]

  const field = Object.keys(fieldNames).find((name) => new RegExp(`\\b${name.replace('_', '[ _]')}\\b`, 'i').test(message))
  const label = field ? fieldNames[field] : 'هذه القيمة'
  const lowered = message.toLowerCase()

  if (lowered.includes('required')) return `${label} مطلوب.`
  if (lowered.includes('valid email') || lowered.includes('email address')) return 'يرجى إدخال بريد إلكتروني صحيح.'
  if (lowered.includes('already been taken') || lowered.includes('unique')) return 'هذه البيانات مستخدمة من قبل.'
  if (lowered.includes('confirmation does not match') || lowered.includes('must be confirmed')) return 'تأكيد كلمة المرور غير متطابق.'
  if (lowered.includes('at least')) return `${label}: الحد الأدنى للطول أو القيمة غير مستوفى.`
  if (lowered.includes('greater than') || lowered.includes('maximum')) return `${label}: تجاوزت القيمة الحد المسموح.`
  if (lowered.includes('file of type') || lowered.includes('mimes')) return `${label}: صيغة الملف غير مدعومة. الصيغ المقبولة JPG وJPEG وPNG وPDF.`
  if (lowered.includes('file') && (lowered.includes('kilobytes') || lowered.includes('size'))) return `${label}: حجم الملف أكبر من الحد المسموح وهو ٥ ميغابايت.`
  if (lowered.includes('must be a number') || lowered.includes('numeric')) return `${label} يجب أن يكون رقماً.`
  if (lowered.includes('must be a string')) return `${label} يجب أن يكون نصاً.`
  return 'تعذر إتمام الطلب. يرجى التحقق من البيانات والمحاولة مرة أخرى.'
}
