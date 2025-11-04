import { TestBed } from '@angular/core/testing';

import { MapsIntegrationService } from './maps-integration.service';

describe('MapsIntegrationService', () => {
  let service: MapsIntegrationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MapsIntegrationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
