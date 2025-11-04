import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { MainScreenComponent } from './main-screen/main-screen.component';
import { MapsIntegrationComponent } from './maps-integration/maps-integration.component';
import { LocationSelectionDialogComponent } from './location-selection-dialog/location-selection-dialog.component';
import { Dv360OnboardComponent } from './dv360-onboard/dv360-onboard.component';
import { Dv360DashboardComponent } from './dv360-dashboard/dv360-dashboard.component';
import { Dv360NewCampaignComponent } from './dv360-new-campaign/dv360-new-campaign.component';
import { Dv360CloneExistingComponent } from './dv360-clone-existing/dv360-clone-existing.component';
import { Dv360CloneIoComponent } from './dv360-clone-io/dv360-clone-io.component';
import { LiAdGroupAdsTreeComponent } from './li-ad-group-ads-tree/li-ad-group-ads-tree.component';
import { Dv360IoTargettingComponent } from './dv360-io-targetting/dv360-io-targetting.component';
import { AddBulkPlacementComponent } from './add-bulk-placement/add-bulk-placement.component';


export const routes: Routes = [
    {path:'', component:MainScreenComponent},

    {path:'login', component:LoginComponent},
    {path:'mapsLocation', component: MapsIntegrationComponent},
    {path: 'bulkLocationSelection', component: LocationSelectionDialogComponent},
    {path: 'dv360Onboard', component: Dv360OnboardComponent},
    {path: 'dv360Dashboard', component: Dv360DashboardComponent},
    {path: 'dv360newCampaign', component:Dv360NewCampaignComponent},
    {path: 'dv360cloneCampaign',component:Dv360CloneExistingComponent},
    {path: 'dv360addPlacement',component: AddBulkPlacementComponent},
    {path: 'dv360cloneIO', component:Dv360CloneIoComponent},
    {path:'lineItem-AdGroup-Ads-Tree', component:LiAdGroupAdsTreeComponent},
    {path: 'io-targetting/:ioflag',component:Dv360IoTargettingComponent}

];
