import { Component, ElementRef, EventEmitter, Input, NgZone, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { GoogleMapsModule } from '@angular/google-maps';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatExpansionPanel } from '@angular/material/expansion';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MapsIntegrationService } from './maps-integration.service';

@Component({
  selector: 'app-maps-integration',
  providers: [],
  standalone: true,
  imports: [CommonModule, FormsModule, MatInputModule, MatExpansionModule, MatIconModule, MatExpansionPanel, GoogleMapsModule, MatFormFieldModule],
  templateUrl: './maps-integration.component.html',
  styleUrl: './maps-integration.component.scss'
})
export class MapsIntegrationComponent {

  @ViewChild('searchInput', { static: true })
  searchInputRef!: ElementRef;
  @Input() index: any;
  @Input() calledFrom: any
  @Output() outputEvent: EventEmitter<string> = new EventEmitter<string>();
  formattedAddress: string = '';
  formattedAddressOutput: any;
  selectedLocations: string[] = [];
  suggestions: any[] = [];
  check = ["Chennai", "Mumbai"]

  constructor(private ngZone: NgZone, private _MapsIntegrationService: MapsIntegrationService) { }

  ngOnInit() {
    this.initializeAutocomplete();
  }
  initializeAutocomplete() {
    this.ngZone.runOutsideAngular(() => {
      const autocomplete = new google.maps.places.Autocomplete(
        this.searchInputRef.nativeElement,
        {
          types: ['geocode'],
        }
      );

      google.maps.event.addListener(autocomplete, 'place_changed', () => {
        this.ngZone.run(() => {
          const place = autocomplete.getPlace();
          if (place && place.formatted_address) {
            this.selectedLocations.push(place.formatted_address);
            // Clear the search input after selection if needed
            this.searchInputRef.nativeElement.value = '';
          }

          if (place && !place.geometry) {
            console.error('Place details not found for input: ', place);
            return;
          }
          if (place) {
            this.formattedAddress = this.formatAddress(place);
            this._MapsIntegrationService.locationAddress = this.formattedAddress;
            this.formattedAddressOutput = { calledFrom: this.calledFrom, location: this.formattedAddress, index: this.index }
            this.outputEvent.emit(this.formattedAddressOutput);
           
          }
        });
      });

      setTimeout(() => {
        google.maps.event.trigger(autocomplete, 'place_changed');
      }, 0);
    });
  }

  formatAddress(place: any): string {
    const addressComponents = place.address_components;

    const pincode = this.extractComponent(addressComponents, 'postal_code');
    const city = this.extractComponent(addressComponents, 'locality');
    const state = this.extractComponent(addressComponents, 'administrative_area_level_1');
    const country = this.extractComponent(addressComponents, 'country');

    let formattedAddress = '';

    if (pincode) {
      formattedAddress += `${pincode}, `;
    }

    if (city && !pincode) {
      formattedAddress += `${city}, `;
    }

    if (state) {
      formattedAddress += `${state}, `;
    }
    if (country) {
      formattedAddress += `${country}`;
    }

    return formattedAddress.trim();
  }

  extractComponent(components: any[], type: string): string {
    const component = components.find((comp) => comp.types.includes(type));
    return component ? component.long_name : '';
  }

  removeLocation(index: number) {
    this.selectedLocations.splice(index, 1);
  }

  onLocationChange(location: string, index: number) {
    this.selectedLocations[index] = location;
  }
}
