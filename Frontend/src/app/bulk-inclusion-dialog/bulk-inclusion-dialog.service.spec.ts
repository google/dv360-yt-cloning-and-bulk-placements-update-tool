import { TestBed } from '@angular/core/testing';

import { BulkInclusionDialogService } from './bulk-inclusion-dialog.service';

describe('BulkInclusionDialogService', () => {
  let service: BulkInclusionDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BulkInclusionDialogService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
