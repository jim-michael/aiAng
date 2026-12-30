import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let httpTestingController: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });

    component = TestBed.createComponent(HomeComponent).componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  function inputEventFor(input: HTMLInputElement): Event {
    const event = new Event('input');
    Object.defineProperty(event, 'target', { value: input });
    return event;
  }

  it('accepts and normalizes English and Persian numerals in the national ID', () => {
    const input = document.createElement('input');
    input.value = '٠12۳٤';

    component.onNationalIdInput(inputEventFor(input));

    expect(input.value).toBe('٠١٢٣٤');
    expect(component.nationalId).toBe('٠١٢٣٤');
  });

  it('rejects non-digit characters in the national ID', () => {
    const alertSpy = spyOn(window, 'alert');
    const input = document.createElement('input');
    input.value = '١a2';

    component.onNationalIdInput(inputEventFor(input));

    expect(input.value).toBe('١٢');
    expect(component.nationalId).toBe('١٢');
    expect(alertSpy).toHaveBeenCalledWith('من فضلك استخدم الأرقام العربية أو الإنجليزية فقط.');
  });

  it('warns and limits the national ID to 14 digits', () => {
    const alertSpy = spyOn(window, 'alert');
    const input = document.createElement('input');
    input.value = '١٢٣٤٥٦٧٨٩٠١٢٣٤٥';

    component.onNationalIdInput(inputEventFor(input));

    expect(input.value).toBe('١٢٣٤٥٦٧٨٩٠١٢٣٤');
    expect(alertSpy).toHaveBeenCalledWith('أنت بتحاول تستخدم أكثر من ١٤ رقم.');
  });

  it('removes non-Arabic text from name fields and the problem description', () => {
    component.onArabicTextChange('firstName', 'أحمد Smith ١٢٣');
    component.onProblemsChange('مشكلة issue ١٢٣');

    expect(component.firstName).toBe('أحمد  ١٢٣');
    expect(component.problems).toBe('مشكلة  ١٢٣');
  });

  it('limits the problem description to 100 words', () => {
    component.onProblemsChange('كلمة '.repeat(101));

    expect(component.problemWordCount).toBe(100);
  });

  it('opens and closes the contact form', () => {
    component.openContactForm();
    expect(component.isContactFormOpen).toBeTrue();

    component.closeContactForm();
    expect(component.isContactFormOpen).toBeFalse();
  });

  it('keeps the contact message Arabic-only and limits it to 100 words', () => {
    component.onContactMessageChange(`${'كلمة '.repeat(100)}extra`);

    expect(component.contactMessageWordCount).toBe(100);
    expect(component.contactMessage).not.toContain('extra');
  });

  it('lists missing required contact fields', () => {
    component.submitContactForm();

    expect(component.contactSubmitNotice).toBe(
      'لا يمكن إرسال معلومات التواصل. لم تدخل: الاسم، رقم التليفون، الإيميل، الرسالة.'
    );
  });

  it('rejects malformed contact email addresses', () => {
    component.contactName = 'أحمد';
    component.contactPhone = '0123456789';
    component.contactMessage = 'أريد الاستفسار';

    for (const email of [
      'not-an-email',
      'name@localhost',
      'name@example.c',
      'first..last@example.com',
      'name@-example.com'
    ]) {
      component.contactEmail = email;
      component.submitContactForm();

      expect(component.contactSubmitNotice).toBe(
        'من فضلك أدخل بريدًا إلكترونيًا بصيغة صحيحة، مثل name@example.com.'
      );
    }

    httpTestingController.expectNone('/api/contact');
  });

  it('posts all contact fields and shows success after submission', () => {
    component.contactName = 'أحمد';
    component.contactPhone = ' 0123456789 ';
    component.contactEmail = 'ahmed@example.com';
    component.contactMessage = 'أريد الاستفسار';

    component.submitContactForm();

    const request = httpTestingController.expectOne('/api/contact');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'أحمد',
      phone: '0123456789',
      email: 'ahmed@example.com',
      message: 'أريد الاستفسار'
    });

    request.flush({
      success: true,
      message: 'تم إرسال رسالة التواصل بنجاح.'
    });

    expect(component.contactSubmitSuccess).toBe('تم إرسال رسالة التواصل بنجاح.');
    expect(component.isContactSubmitting).toBeFalse();
  });

  it('shows an error and re-enables contact submission when the server rejects the request', () => {
    component.contactName = 'أحمد';
    component.contactPhone = '0123456789';
    component.contactEmail = 'ahmed@example.com';
    component.contactMessage = 'أريد الاستفسار';

    component.submitContactForm();
    httpTestingController.expectOne('/api/contact').flush(
      { message: 'Failed' },
      { status: 500, statusText: 'Server Error' }
    );

    expect(component.contactSubmitNotice).toBe(
      'تعذر إرسال رسالة التواصل (رمز الخطأ 500). يرجى المحاولة مرة أخرى.'
    );
    expect(component.isContactSubmitting).toBeFalse();
  });

  it('lists required fields and does not proceed when they are missing', () => {
    const alertSpy = spyOn(window, 'alert');

    component.submitForm();

    expect(alertSpy).toHaveBeenCalledWith(
      'لا يمكن إرسال المعلومات. لم تدخل: الاسم الأول، الاسم الأخير، الرقم القومي (١٤ رقمًا)، دليل المحكمة.'
    );
    httpTestingController.expectNone('/api/tenantdata');
  });

  it('sends all form fields and the evidence file as multipart form data', () => {
    const evidence = new File(['court evidence'], 'evidence.jpg', { type: 'image/jpeg' });
    component.firstName = 'أحمد';
    component.middleNames = 'محمد';
    component.lastName = 'علي';
    component.nationalId = '١٢٣٤٥٦٧٨٩٠١٢٣٤';
    component.problems = 'مشكلة أخرى';
    component.evidence = evidence;

    component.submitForm();

    const request = httpTestingController.expectOne('/api/tenantdata');
    expect(request.request.method).toBe('POST');
    expect(request.request.body instanceof FormData).toBeTrue();
    const body = request.request.body as FormData;
    expect(body.get('firstName')).toBe('أحمد');
    expect(body.get('middleNames')).toBe('محمد');
    expect(body.get('lastName')).toBe('علي');
    expect(body.get('nationalId')).toBe('١٢٣٤٥٦٧٨٩٠١٢٣٤');
    expect(body.get('problems')).toBe('مشكلة أخرى');
    expect(body.get('evidence')).toBe(evidence);

    request.flush({
      success: true,
      message: 'تم قبول المستند وحفظه في قاعدة البيانات بنجاح.'
    });

    expect(component.submitSuccess).toBe('تم قبول المستند وحفظه في قاعدة البيانات بنجاح.');
    expect(component.isSubmitting).toBeFalse();
  });

  it('alerts the user with the backend Arabic message when the document is rejected', () => {
    const alertSpy = spyOn(window, 'alert');
    component.firstName = 'أحمد';
    component.lastName = 'علي';
    component.nationalId = '١٢٣٤٥٦٧٨٩٠١٢٣٤';
    component.evidence = new File(['court evidence'], 'evidence.jpg', { type: 'image/jpeg' });

    component.submitForm();
    httpTestingController.expectOne('/api/tenantdata').flush(
      { success: false, message: 'المستند غير صالح، يُرجى المحاولة مرة أخرى.' },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(component.submitError).toBe('المستند غير صالح، يُرجى المحاولة مرة أخرى.');
    expect(alertSpy).toHaveBeenCalledWith('المستند غير صالح، يُرجى المحاولة مرة أخرى.');
    expect(component.isSubmitting).toBeFalse();
  });

  it('uses a generic alert when an upload failure has no backend message', () => {
    const alertSpy = spyOn(window, 'alert');
    component.firstName = 'أحمد';
    component.lastName = 'علي';
    component.nationalId = '١٢٣٤٥٦٧٨٩٠١٢٣٤';
    component.evidence = new File(['court evidence'], 'evidence.jpg', { type: 'image/jpeg' });

    component.submitForm();
    httpTestingController.expectOne('/api/tenantdata').flush(
      {},
      { status: 500, statusText: 'Server Error' }
    );

    const genericMessage = 'تعذر إرسال المعلومات (رمز الخطأ 500). يرجى المحاولة مرة أخرى.';
    expect(component.submitError).toBe(genericMessage);
    expect(alertSpy).toHaveBeenCalledWith(genericMessage);
    expect(component.isSubmitting).toBeFalse();
  });
});
