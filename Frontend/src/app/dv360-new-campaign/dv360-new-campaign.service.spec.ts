import { TestBed } from '@angular/core/testing';

import { Dv360NewCampaignService } from './dv360-new-campaign.service';

describe('Dv360NewCampaignService', () => {
  let service: Dv360NewCampaignService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Dv360NewCampaignService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
