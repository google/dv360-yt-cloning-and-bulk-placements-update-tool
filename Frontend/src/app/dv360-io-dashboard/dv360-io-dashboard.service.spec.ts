import { TestBed } from '@angular/core/testing';

import { Dv360IoDashboardService } from './dv360-io-dashboard.service';

describe('Dv360IoDashboardService', () => {
  let service: Dv360IoDashboardService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Dv360IoDashboardService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
