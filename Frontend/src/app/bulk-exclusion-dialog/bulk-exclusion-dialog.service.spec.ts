import { TestBed } from '@angular/core/testing';

import { BulkExclusionDialogService } from './bulk-exclusion-dialog.service';

describe('BulkExclusionDialogService', () => {
  let service: BulkExclusionDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BulkExclusionDialogService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
