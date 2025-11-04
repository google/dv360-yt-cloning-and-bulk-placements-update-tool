import { TestBed } from '@angular/core/testing';

import { Dv360DashboardService } from './dv360-dashboard.service';

describe('Dv360DashboardService', () => {
  let service: Dv360DashboardService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Dv360DashboardService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
