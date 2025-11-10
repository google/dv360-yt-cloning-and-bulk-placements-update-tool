/*
Copyright 2025 Google LLC
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
*/

import { Component, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { LoginService } from './login.service';
import { NgZone } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { interval, Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
declare var google: any;

@Component({
  selector: 'app-login',
  standalone: true,
  providers: [],
  imports: [CommonModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  selectedApp: string;
  user_email: string = '';
  code: any;
  state: any;
  private popupWindow: Window | null = null;
  token: any;
  isRefStatus: boolean = false;
  user_Name: string = '';
  logoUrl: SafeResourceUrl | undefined;
  constructor(private ngZone: NgZone, private router: Router, public route: ActivatedRoute, private _loginService: LoginService, private dom: DomSanitizer) {
    this.logoUrl = this.dom.bypassSecurityTrustResourceUrl('src/app/assets/logo.png');
    this.selectedApp = '';
  }
  ngOnInit(): void {

    this.route.queryParams.subscribe(params => {
      this.selectedApp = params['app'];
    });

    google.accounts.id.initialize({
      callback: (resp: any) => {
        if (resp) {
          this.handleLogin(resp)
        }
      }
    })
    google.accounts.id.renderButton(document.getElementById("google-btn"), {
      theme: 'filled-blue',
      size: 'large',
      shape: 'rectangle',
      width: 350
    })
  }

  private decodeToken(token: string) {
    return JSON.parse(atob(token.split(".")[1]));
  }

  handleLogin(response: any) {
    if (response) {
      const payLoad = this.decodeToken(response.credential);
      this.user_email = payLoad.email;
      this.user_Name = payLoad.given_name + ' ' + payLoad.family_name;
      let loggedInUserDetails = ''
      if (payLoad['email_verified'] == true) {
        loggedInUserDetails = payLoad['email']
      }
      sessionStorage.setItem("loggedInUser", loggedInUserDetails);
  
      this._loginService.authorized(this.user_email, this.user_Name).subscribe(response => {
        if (response.status == 'pending' && response.authorization_url != '') {
          this.ngZone.run(() => {
            this.popupWindow = window.open(response.authorization_url, '_blank', 'width=700,height=500');
            if (this.popupWindow) {
              window.addEventListener('message', this.receiveMessage.bind(this), false);
            }
          });
        } else if (response.status == 'complete') {
          this.ngZone.run(() => {
            this.redirectAfterAuth();
          });
        }
      });
    }
  }
  
  receiveMessage(event: MessageEvent): void {
    if (event.data === 'Your credentials have been onboarded securely.') {
      this.redirectAfterAuth();
    }
  }
  
  redirectAfterAuth() {
    const selectedApp = this.router.url.includes("GoogleAds") ? "GoogleAds" : "DV360";
    if (selectedApp === "GoogleAds") {
      this.router.navigate(['/overview']);
    } else if (selectedApp === "DV360") {
      this.router.navigate(['/dv360Onboard'], {state: { id: this.user_email }});
    }

}
}