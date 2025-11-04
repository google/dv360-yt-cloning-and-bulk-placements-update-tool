import { TestBed } from '@angular/core/testing';

import { LiAdGroupAdsTreeService } from './li-ad-group-ads-tree.service';

describe('LiAdGroupAdsTreeService', () => {
  let service: LiAdGroupAdsTreeService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LiAdGroupAdsTreeService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
