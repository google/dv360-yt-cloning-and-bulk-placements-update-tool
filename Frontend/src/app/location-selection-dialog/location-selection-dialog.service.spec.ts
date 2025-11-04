import { TestBed } from '@angular/core/testing';

import { LocationSelectionDialogService } from './location-selection-dialog.service';

describe('LocationSelectionDialogService', () => {
  let service: LocationSelectionDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LocationSelectionDialogService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
