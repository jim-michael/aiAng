import { Component } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, NgIf, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
  constructor(private readonly http: HttpClient) {}

  firstName = '';
  middleNames = '';
  lastName = '';
  nationalId = '';
  problems = '';
  evidence: File | null = null;
  isSubmitting = false;
  submitError = '';
  submitSuccess = '';
  isContactFormOpen = false;
  contactName = '';
  contactPhone = '';
  contactEmail = '';
  contactMessage = '';
  isContactSubmitting = false;
  contactSubmitNotice = '';
  contactSubmitSuccess = '';

  get problemWordCount(): number {
    return this.problems.trim() ? this.problems.trim().split(/\s+/).length : 0;
  }

  get contactMessageWordCount(): number {
    return this.contactMessage.trim() ? this.contactMessage.trim().split(/\s+/).length : 0;
  }

  onArabicTextChange(
    field: 'firstName' | 'middleNames' | 'lastName' | 'contactName',
    value: string
  ): void {
    this[field] = this.filterArabicText(value);
  }

  openContactForm(): void {
    this.isContactFormOpen = true;
    this.contactSubmitNotice = '';
    this.contactSubmitSuccess = '';
  }

  closeContactForm(): void {
    this.isContactFormOpen = false;
  }

  onContactMessageChange(value: string): void {
    const arabicText = this.filterArabicText(value);
    const words = arabicText.trim().split(/\s+/).filter(Boolean);
    this.contactMessage = words.length > 100 ? words.slice(0, 100).join(' ') : arabicText;
  }

  submitContactForm(): void {
    if (this.isContactSubmitting) {
      return;
    }

    this.contactName = this.filterArabicText(this.contactName);
    this.contactMessage = this.filterArabicText(this.contactMessage);

    const missingFields: string[] = [];

    if (!this.contactName.trim()) {
      missingFields.push('الاسم');
    }

    if (!this.contactPhone.trim()) {
      missingFields.push('رقم التليفون');
    }

    if (!this.contactEmail.trim()) {
      missingFields.push('الإيميل');
    }

    if (!this.contactMessage.trim()) {
      missingFields.push('الرسالة');
    }

    if (missingFields.length) {
      this.contactSubmitNotice = `لا يمكن إرسال معلومات التواصل. لم تدخل: ${missingFields.join('، ')}.`;
      return;
    }

    const email = this.contactEmail.trim();
    const emailPattern =
      /^[A-Za-z0-9]+(?:[._%+-][A-Za-z0-9]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

    if (!emailPattern.test(email)) {
      this.contactSubmitNotice = 'من فضلك أدخل بريدًا إلكترونيًا بصيغة صحيحة، مثل name@example.com.';
      return;
    }

    this.isContactSubmitting = true;
    this.contactSubmitNotice = '';
    this.contactSubmitSuccess = '';

    this.http.post('/api/contact', {
      name: this.contactName.trim(),
      phone: this.contactPhone.trim(),
      email: this.contactEmail.trim(),
      message: this.contactMessage.trim()
    }).subscribe({
      next: () => {
        this.contactSubmitSuccess = 'تم إرسال رسالة التواصل بنجاح.';
        this.isContactSubmitting = false;
      },
      error: (error: unknown) => {
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        this.contactSubmitNotice = status
          ? `تعذر إرسال رسالة التواصل (رمز الخطأ ${status}). يرجى المحاولة مرة أخرى.`
          : 'تعذر الاتصال بالخادم. تحقق من تشغيله ثم حاول مرة أخرى.';
        this.isContactSubmitting = false;
      }
    });
  }

  private filterArabicText(value: string): string {
    return value.replace(/[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s]/g, '');
  }

  onNationalIdInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const enteredValue = input.value;
    const normalizedValue = enteredValue.replace(/[0-9\u06F0-\u06F9]/g, (digit) => {
      const codePoint = digit.charCodeAt(0);
      const arabicDigit = codePoint >= 0x06F0 ? codePoint - 0x06F0 : codePoint - 0x30;
      return String.fromCharCode(0x0660 + arabicDigit);
    });
    const digitsOnly = normalizedValue.replace(/[^٠-٩]/g, '');

    if (digitsOnly !== normalizedValue) {
      window.alert('من فضلك استخدم الأرقام العربية أو الإنجليزية فقط.');
    }

    if (digitsOnly.length > 14) {
      window.alert('أنت بتحاول تستخدم أكثر من ١٤ رقم.');
    }

    this.nationalId = digitsOnly.slice(0, 14);
    input.value = this.nationalId;
  }

  onEvidenceSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    if (!file) {
      this.evidence = null;
      return;
    }

    const hasJpegExtension = /\.jpe?g$/i.test(file.name);
    const hasJpegType = !file.type
      || file.type === 'image/jpeg'
      || file.type === 'image/jpg'
      || file.type === 'image/pjpeg'
      || file.type === 'application/octet-stream';

    if (!hasJpegExtension || !hasJpegType) {
      window.alert('من فضلك اختر ملفًا بصيغة JPG أو JPEG فقط.');
      input.value = '';
      this.evidence = null;
      return;
    }

    this.evidence = file;
  }

  onProblemsChange(value: string): void {
    const arabicText = this.filterArabicText(value);
    const words = arabicText.trim().split(/\s+/).filter(Boolean);
    this.problems = words.length > 100 ? words.slice(0, 100).join(' ') : arabicText;
  }

  submitForm(): void {
    if (this.isSubmitting) {
      return;
    }

    this.firstName = this.filterArabicText(this.firstName);
    this.middleNames = this.filterArabicText(this.middleNames);
    this.lastName = this.filterArabicText(this.lastName);
    this.problems = this.filterArabicText(this.problems);

    const evidence = this.evidence;
    const missingFields: string[] = [];

    if (!this.firstName.trim()) {
      missingFields.push('الاسم الأول');
    }

    if (!this.lastName.trim()) {
      missingFields.push('الاسم الأخير');
    }

    if (!/^[٠-٩]{14}$/.test(this.nationalId)) {
      missingFields.push('الرقم القومي (١٤ رقمًا)');
    }

    if (!evidence) {
      missingFields.push('دليل المحكمة');
    }

    if (missingFields.length) {
      window.alert(`لا يمكن إرسال المعلومات. لم تدخل: ${missingFields.join('، ')}.`);
      return;
    }

    if (!evidence) {
      return;
    }

    const formData = new FormData();
    formData.append('firstName', this.firstName.trim());
    formData.append('middleNames', this.middleNames.trim());
    formData.append('lastName', this.lastName.trim());
    formData.append('nationalId', this.nationalId);
    formData.append('problems', this.problems.trim());
    formData.append('evidence', evidence);

    this.isSubmitting = true;
    this.submitError = '';
    this.submitSuccess = '';

    try {
      this.http.post('/api/tenantdata', formData).subscribe({
        next: (response: { success?: boolean; message?: string }) => {
          const successMessage = response.message?.trim()
            || 'تم قبول المستند وحفظه في قاعدة البيانات بنجاح.';
          this.submitSuccess = successMessage;
          window.alert(successMessage);
          this.isSubmitting = false;
        },
        error: (error: unknown) => this.handleSubmitError(error)
      });
    } catch (error: unknown) {
      this.handleSubmitError(error);
    }
  }

  private handleSubmitError(error: unknown): void {
    const status = error instanceof HttpErrorResponse ? error.status : 0;
    const responseMessage = error instanceof HttpErrorResponse
      && typeof error.error?.message === 'string'
      ? error.error.message.trim()
      : '';
    this.submitError = responseMessage || (status
      ? `تعذر إرسال المعلومات (رمز الخطأ ${status}). يرجى المحاولة مرة أخرى.`
      : 'تعذر الاتصال بالخادم. تحقق من تشغيله ثم حاول مرة أخرى.');
    window.alert(this.submitError);
    this.isSubmitting = false;
  }
}