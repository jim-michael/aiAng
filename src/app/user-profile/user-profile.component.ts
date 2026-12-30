import { Component } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { NgFor, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

interface TenantSearchResult {
  found: boolean;
  nationalId: string;
  firstName?: string;
  middleNames?: string;
  lastName?: string;
  comments?: string[];
}

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [FormsModule, NgIf, NgFor, RouterLink],
  templateUrl: './user-profile.component.html',
  styleUrl: './user-profile.component.css'
})
export class UserProfileComponent {
  nationalId = '';
  searchError = '';
  isSearching = false;
  result: TenantSearchResult | null = null;

  constructor(private readonly http: HttpClient) {}

  onNationalIdInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const normalized = this.normalizeDigits(input.value);
    const digitsOnly = normalized.replace(/[^٠-٩]/g, '');

    if (digitsOnly !== normalized) {
      this.searchError = 'من فضلك أدخل الأرقام فقط.';
    } else if (digitsOnly.length === 14) {
      this.searchError = '';
    }

    this.nationalId = digitsOnly.slice(0, 14);
    input.value = this.nationalId;
  }

  searchTenant(): void {
    this.searchError = '';
    this.result = null;

    if (!/^[٠-٩]{14}$/.test(this.nationalId)) {
      this.searchError = 'من فضلك أدخل الرقم القومي المكوّن من 14 رقمًا.';
      return;
    }

    this.isSearching = true;
    this.http.get<TenantSearchResult>(`/api/tenant/${encodeURIComponent(this.nationalId)}`).subscribe({
      next: (result) => {
        this.result = result;
        this.isSearching = false;
      },
      error: (error: unknown) => {
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        this.searchError = status
          ? `تعذر البحث في قاعدة البيانات (رمز الخطأ ${status}).`
          : 'تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.';
        this.isSearching = false;
      }
    });
  }

  closeResult(): void {
    this.result = null;
  }

  private normalizeDigits(value: string): string {
    let result = '';
    for (const character of value) {
      const code = character.charCodeAt(0);
      if (code >= 48 && code <= 57) {
        result += String.fromCharCode(0x0660 + code - 48);
      } else if (code >= 0x0660 && code <= 0x0669) {
        result += character;
      } else if (code >= 0x06f0 && code <= 0x06f9) {
        result += String.fromCharCode(0x0660 + code - 0x06f0);
      } else {
        result += character;
      }
    }
    return result;
  }
}