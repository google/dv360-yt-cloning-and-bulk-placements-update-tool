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

import { ChangeDetectorRef } from '@angular/core';
import {  Component, OnInit  } from '@angular/core';
import { Router ,NavigationStart ,NavigationEnd ,NavigationError } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { NgZone } from '@angular/core';

import { SocialAuthService, GoogleSigninButtonModule } from '@abacritt/angularx-social-login';
import { MainScreenService } from './main-screen.service';
import { ToastrService } from 'ngx-toastr';
import * as CryptoJS from 'crypto-js';
import { environment } from '../../environments/environment';

declare var google: any;

@Component({
  selector: 'app-main-screen',
  standalone: true,
  imports: [CommonModule,MatProgressSpinner,GoogleSigninButtonModule],
  templateUrl: './main-screen.component.html',
  styleUrl: './main-screen.component.scss'
})
export class MainScreenComponent implements OnInit  {
  isOpen = false;
  user:any;
  loader = false;
  loggedIn: boolean;
  onclickSignin = false;
  private popupWindow: Window | null = null;
  gads = 'assets/images/google-ads.png';
  secretKey = 'videoAds-encryption';
  dv360 = "assets/images/dv-360.png"
  gadsloginStatus = false;
  user_Name: string = ''
  d360loginStatus = false;
  constructor(private cdr: ChangeDetectorRef,private router: Router,
    
    private socialAuthService1: SocialAuthService, 
    private socialAuthService2: SocialAuthService,  
    private ngZone: NgZone,private socialAuthService: SocialAuthService, private authService:SocialAuthService,@Inject(DOCUMENT) private document: Document,@Inject(PLATFORM_ID) private platformId: Object,private mainscreenservice:MainScreenService, private toastr: ToastrService,) {
   this.gadsloginStatus = this.getLocalStorage('loggedInUser')== null ? false:true;
   this.d360loginStatus = this.getLocalStorage('dv360loggedInUser')== null ? false:true;
   this.loggedIn = this.gadsloginStatus || this.d360loginStatus;
   this.mainscreenservice.app_header$.next('YouTube Video Ads Automation Tool');

   this.router.events.subscribe(event => {
    if (event instanceof NavigationStart) {
        this.loader = true;  
        this.cdr.detectChanges();
    }
    if (event instanceof NavigationEnd || event instanceof NavigationError) {
        this.loader = false;  
        this.cdr.detectChanges();
    }
  });
   
  }

  user_email: string = '';
  ngOnInit(): void {
    this.initializeGoogleSignInButtons();
    if(!this.user_email){
      this.loggedIn =false;
      this.gadsloginStatus = false
      this.d360loginStatus = false
 
      this.onclickSignin = true;

      localStorage.clear(); 
      this.initializeGoogleSignInButtons()
    }
  }

    
  verifyDv360(au)
   {
  this.loader = true
  this.mainscreenservice.authorized(this.user_email, this.user_Name).subscribe(response => {
    if (response.status == 'pending' && response.authorization_url != '') {
      this.ngZone.run(() => {
        this.popupWindow = window.open(response.authorization_url, '_blank', 'width=700,height=500');
        if (this.popupWindow) {
          window.addEventListener('message', this.receiveMessage.bind(this), false);
        }
      });
    } else if (response.status == 'complete') {
      this.ngZone.run(() => {
     
        this.mainscreenservice.fetchList(au).subscribe({
          next: (user) => {
            this.mainscreenservice.partnerAndAdvertiserList.set('partnerList', user);
        
            if (user.is_allowed) {
              this.loader = false;
              localStorage.setItem(
                "dv360loggedInUser",
                this.encryptEmail(this.user_email, 'dv360loggedInUser')
              );
              localStorage.setItem(
                "loggedInUser",
                this.encryptEmail(this.user_email, 'loggedInUser')
              );
              this.d360loginStatus = true;
              this.redirectAfterAuth('DV360');
            } else {
              this.loader = false;
              this.toastr.error(
                `You don't have access to this tool, kindly reach out to your DV360 Admin`,
                'Error',
                {
                  closeButton: true,
                  positionClass: 'toast-top-right',
                  timeOut: 5000,
                }
              );
            }
          },
        
          error: (error) => {
            this.loader = false;
        
            if (error.status === 500) {
              this.toastr.error(
                `Internal Server Error. Please try again later.`,
                'Error',
                {
                  closeButton: true,
                  positionClass: 'toast-top-right',
                  timeOut: 5000,
                }
              );
            } else {
              this.toastr.error(
                `You don't have access to this tool, kindly reach out to your DV360 Admin`,
                'Error',
                {
                  closeButton: true,
                  positionClass: 'toast-top-right',
                  timeOut: 5000,
                }
              );
            }
          },
        
          complete: () => {
            console.log("Request completed successfully.");
          }
        });
        
      });
    }
  });


  

  
}

getLocalStorage(key: string): string | null {  
    if (isPlatformBrowser(this.platformId)) {  
      return localStorage.getItem(key);
    }
    return null;
  }

  redirectAfterAuth(val) {
  
    if (val === "GoogleAds") {

      this.mainscreenservice.appValue = 'GoogleAds';
      this.router.navigate(['/googleads-options'], {state: { id: this.user_email }});
    } else  {
      this.mainscreenservice.appValue = 'DV360';
      this.router.navigate(['/dv360Onboard'], {state: { id: this.user_email }});
    }
}



dv360login(val)
{
  this.mainscreenservice.appValue = val;
}


checkDv360Login(){
  this.dv360login('DV360');
  if (!this.user_email) {

    this.loader = false;
    this.loggedIn = false;
    const confirmRedirect = confirm(
      "You skipped the single tap login , change your site settings . Would you like to return to the home page?"
    );
    if (confirmRedirect) {
      this.loggedIn = false;
      this.onclickSignin = true;

      localStorage.clear(); 
      this.initializeGoogleSignInButtons()
    }
  }
  else{
    localStorage.setItem("loggedInUser", this.encryptEmail(this.user_email,'loggedInUser'));
 
  if(this.d360loginStatus ){
   
    this.loader =true
    this.mainscreenservice.authorized(this.user_email, this.user_Name).subscribe(response => {
      if (response.status == 'pending' && response.authorization_url != '') {
        this.ngZone.run(() => {
          this.popupWindow = window.open(response.authorization_url, '_blank', 'width=700,height=500');
          if (this.popupWindow) {
            window.addEventListener('message', this.receiveMessage.bind(this), false);
          }
        });
      } else if (response.status == 'complete') {
        this.ngZone.run(() => {
          this.loader = false;
        
          this.redirectAfterAuth('DV360');
        });
      }
    });

  }
  else{
    this.verifyDv360(this.mainscreenservice.decryptEmail(this.getLocalStorage("loggedInUser"),'loggedInUser') )
  }

}

}



encryptEmail(email: string,key): string {
  const encryptedEmail = CryptoJS.AES.encrypt(email, key).toString();
  return encryptedEmail;
}

receiveMessage(event: MessageEvent): void {
  if (event.data === 'Your credentials have been onboarded securely.') {
    if(this.mainscreenservice.appValue != ''){
      this.redirectAfterAuth(this.mainscreenservice.appValue);
    }
  }
}




initializeGoogleSignInButtons(): void {
  this.cdr.detectChanges();

  setTimeout(() => {
    if (typeof google === 'undefined' || !google.accounts) {
      console.error('Google API is not loaded yet.');
      this.loader = false;
      
      this.cdr.detectChanges();
      window.location.reload();
      return;
    }

    // Render Google sign-in button 1 with socialAuthService1
    this.renderGoogleSignInButton1('google-signin-button-1', this.socialAuthService1);

    // Render Google sign-in button 2 with socialAuthService2
    this.renderGoogleSignInButton2('google-signin-button-2', this.socialAuthService2);
  }, 0);
}


renderGoogleSignInButton1(buttonId: string, socialAuthService: SocialAuthService): void {
  // Initialize Google sign-in
  google.accounts.id.initialize({
    client_id: environment.client_id, // Use your client ID
    callback: (response: any) => {
      this.loader = true;

      this.handleFirstGoogleSignIn(response);
    },
  });


  google.accounts.id.renderButton(
    document.getElementById(buttonId),
    { theme: 'outline', size: 'medium' }
  );


  socialAuthService.authState.subscribe((response) => {

    this.loader = false;  // Stop loader after sign-in
    this.user_email = response.email;
    this.user_Name = `${response.firstName} ${response.lastName}`;
    this.loggedIn = true; // Mark user as logged in
    this.loader = true;
    this.cdr.detectChanges();
  });
}


renderGoogleSignInButton2(buttonId: string, socialAuthService: SocialAuthService): void {
  // Initialize Google sign-in
  google.accounts.id.initialize({
    client_id: environment.client_id, // Use your client ID
    callback: (response: any) => {
      this.loader = true;
      // this.handleGoogleSignIn2(response);
      this.handleSecondGoogleSignIn(response);
    },
  });

  // Render Google sign-in button in the specified element
  google.accounts.id.renderButton(
    document.getElementById(buttonId),
    { theme: 'outline', size: 'medium' }
  );

  // Attach the event listener to the button using socialAuthService
  socialAuthService.authState.subscribe((response) => {
    
   
    this.loader = false;  // Stop loader after sign-in
    this.user_email = response.email;
    this.user_Name = `${response.firstName} ${response.lastName}`;
    this.loggedIn = true; // Mark user as logged in
    this.cdr.detectChanges();
  });
}




 
  handleFirstGoogleSignIn(response: any): void {


   
  }


  handleSecondGoogleSignIn(response: any): void {
    this.cdr.detectChanges();

    this.dv360login('DV360');

    const userDetails = this.decodeJwtToken(response.credential);
  
    if (userDetails) {
  
      this.testauth(userDetails);
    } else {
      console.error('Failed to extract user details from the response.');
      alert('Failed to extract user details from the response.');
    }

   

  }


testauth(userDetails:any): void {

  this.authService.authState.subscribe(authRes=> {

    this.loader = true;
    this.user_email = authRes.email;
    this.user_Name = authRes.firstName + ' ' +authRes.lastName
    if(this.loggedIn){
      this.loader = false;
      return;
    }});

  {
    this.onclickSignin = true
     userDetails
    
     this.loader = true;
     this.user_email = userDetails.email;
     this.user_Name = userDetails.given_name + ' ' +userDetails.family_name
     localStorage.setItem("loggedInUser", this.encryptEmail(this.user_email,'loggedInUser'));
     if(this.loggedIn){
       this.loader = false;
       return;
     }

     
     if (this.mainscreenservice.appValue == 'GoogleAds' && !this.d360loginStatus) {
      localStorage.setItem("loggedInUser", this.encryptEmail(this.user_email,'loggedInUser'));

      this.mainscreenservice.authorized(this.user_email, this.user_Name).subscribe(response => {
        this.loader= true;

        if (response.status == 'pending' ) {

          if(response.authorization_url != ''){
     
          this.ngZone.run(() => {
            this.popupWindow = window.open(response.authorization_url, '_blank', 'width=700,height=500');
            if (this.popupWindow) {
              window.addEventListener('message', this.receiveMessage.bind(this), false);
            }
          });
        }
       



        } 
        
        else if (response.status == 'complete') {
          this.ngZone.run(() => {

            this.onclickSignin = false;
            this.loader = false;
            this.redirectAfterAuth('GoogleAds');
          });
        }

      });
      this.loader = false;
      return;
    } 
     if( !this.d360loginStatus)
     {
       if(this.mainscreenservice.appValue == 'DV360')
       {
       this.verifyDv360(userDetails.email);
       return;
       }
     }
     this.loader = false;
     this.gadsloginStatus = true;
     
      
       
    
     } 
}

  decodeJwtToken(token: string): any {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => `%${('00' + c.charCodeAt(0).toString(16)).slice(-2)}`)
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Error decoding JWT token:', error);
      return null;
    }
  }

}