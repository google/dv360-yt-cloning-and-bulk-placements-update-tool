/*
Copyright 2025 Google LLC
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
*/


import { Component, Input, OnInit, Output,EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FlatTreeControl } from '@angular/cdk/tree';
import {
  MatTreeFlatDataSource,
  MatTreeFlattener,
  MatTreeModule,
} from '@angular/material/tree';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTreeNode } from '@angular/material/tree';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { MatButton } from '@angular/material/button';
import { Dv360IoTargetService } from '../dv360-io-targetting/dv360-io-targetting.service';
import { MatChipRow } from '@angular/material/chips';
import { MatChipRemove } from '@angular/material/chips';
import { MatFormField } from '@angular/material/form-field';
import { MatFormFieldControl } from '@angular/material/form-field';
import { MatLabel } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DetailsEditFormService } from '../details-edit-form/details-edit-form.service';
import { MatOption } from '@angular/material/core';
import { ToastrService } from 'ngx-toastr';
import { AD_GRP_MAX_COUNT, AD_GRP_MAX_COUNT_MSG } from '../dv360-io-targetting/models/targeting.model';
interface TreeNode {
  name: string;
  id: string;
  children?: TreeNode[];
}

const TREE_DATA: TreeNode[] = [];

interface ExampleFlatNode {
  expandable: boolean;
  name: string;
  level: number;
  id: string;
}

@Component({
  selector: 'app-category-targeting',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTreeModule,
    MatButtonModule,
    MatIconModule,
    MatIcon,
    MatChipRemove,
    MatInputModule,
    MatFormField,
    MatLabel,
    MatTreeNode,
    MatChipRow,
    MatIconButton,
    MatTreeModule,
    MatButton,
    MatOption,
  ],
  templateUrl: './category-targeting.component.html',
  styleUrl: './category-targeting.component.scss',
})
export class CategoryTargetingComponent {
  @Input () treeIndex = null;
  
  private _transformer = (node: TreeNode, level: number) => {
    return {
      expandable: !!node.children && node.children.length > 0,
      name: node.name,
      level: level,
      id: node.id,
    };
  };
  treeControl = new FlatTreeControl<ExampleFlatNode>(
    (node) => node.level,
    (node) => node.expandable
  );
  hasChild = (_: number, node: ExampleFlatNode) => node.expandable;
  treeFlattener = new MatTreeFlattener(
    this._transformer,
    (node) => node.level,
    (node) => node.expandable,
    (node) => node.children
  );
  categoryListData: any = [];
  inclusionList: any[] = [];
  exclusionList: any[] = [];
  @Input() categoryTargetingData: any;
  @Output() setCategoryValues = new EventEmitter<any>()
  @Input() ioRouterFlag = false;
 
  dataSource = new MatTreeFlatDataSource(this.treeControl, this.treeFlattener);
  filteredDataSource = new MatTreeFlatDataSource(
    this.treeControl,
    this.treeFlattener
  );

  structuredCategoryList: any;
  displayNameAndIdMap: {} = {};
  displayNameAndIdNodeOneMap: {} = {};
  displayNameAndIdNodeTwoMap: {} = {};
  searchText = '';
  displayNameAndIdNodeThreeMap: {} = {};
  displayNameAndIdNodeFourMap: {} = {};
  parentNodeFlag: boolean = false;
  childNodeFlag: boolean = false;
  hiddenIncludeNodes: Set<string> = new Set();
  disabledExcludeNodes: Set<string> = new Set();

  constructor(
    private iotargetservice: Dv360IoTargetService,
    private toastr:ToastrService,
    private _DetailsEditFormService: DetailsEditFormService
  ) { }

  ngAfterViewInit(): void { }

  ngOnInit() {
    this.categoryListData = JSON.parse(
      localStorage.getItem('categories_targeting_data')
    );
    if (this.categoryTargetingData) {
      if (
        this.categoryTargetingData['catIncList'] &&
        this.categoryTargetingData['catIncList'].length > 0
      ) {
        this.inclusionList = this.categoryTargetingData['catIncList'];
      }
      if (
        this.categoryTargetingData['catExcList'] &&
        this.categoryTargetingData['catExcList'].length > 0
      ) {
        this.exclusionList = this.categoryTargetingData['catExcList'];
      }
    }
    const nestedData = this.buildTree(this.categoryListData);
    this.dataSource.data = nestedData;
    this.filteredDataSource.data = this.dataSource.data;
    //prefilling logic
   
  }

  checkHeadNode(name, id) {
    let keysList = Object.keys(this.displayNameAndIdMap);
    if (keysList.includes(id) && this.displayNameAndIdMap[id] == name) {
      return true;
    }
    return false;
  }

  removeInc(id: string): void {
    const ind = this.inclusionList.findIndex((i) => i === id);
    if (ind !== -1) {
      this.inclusionList.splice(ind, 1);
      this.hiddenIncludeNodes.delete(id);
      this.resetChildNodesState(id);
    }
   
    this.updateList();
  }
  removeExc(id: string): void {
    const ind = this.exclusionList.findIndex((i) => i === id);
    if (ind !== -1) {
      this.exclusionList.splice(ind, 1);
      this.resetChildNodesState(id);
    }
 
    this.updateList();
  }

  resetChildNodesState(parentId: string): void {
    const children = this.getChildren(parentId);
    children.forEach(child => {
      this.disabledExcludeNodes.delete(child.id);
      if (!this.inclusionList.some(id => this.isAncestor(id, child.id))) {
        this.hiddenIncludeNodes.delete(child.id);
      }
      // this.hiddenIncludeNodes.delete(child.id);

      this.resetChildNodesState(child.id);
    });
  }
  isAncestor(ancestorId: string, childId: string): boolean {
    const ancestor = this.treeControl.dataNodes.find(node => node.id === ancestorId);
    const child = this.treeControl.dataNodes.find(node => node.id === childId);
    return ancestor && child ? this.treeControl.getDescendants(ancestor).includes(child) : false;
  }



  clearAll(listName: string): void {
    listName == 'Excluded'
      ? (this.exclusionList = [])
      : (this.inclusionList = []);

    this.hiddenIncludeNodes.clear();
    this.disabledExcludeNodes.clear();

    this.updateList();
  }


  updateList(): void {
    this.setCategoryValues.emit({incList:this.inclusionList,excList:this.exclusionList})
  }
  showLimitError()
  {
    this.toastr.error(AD_GRP_MAX_COUNT_MSG,'Error',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500});
  }
  include(data: string): void {
    if(this.treeIndex && this.iotargetservice.checkLimit(this.treeIndex) >= AD_GRP_MAX_COUNT){
      this.showLimitError()
      return;
    }
    this.removeExc(data);
    if (this.inclusionList.findIndex((id) => id == data) == -1)
      this.inclusionList.push(data);
    this.updateList();

    this.applyInclusionEffects(data);
  }


  exclude(data): void {
    if(this.treeIndex && this.iotargetservice.checkLimit(this.treeIndex) >= AD_GRP_MAX_COUNT){
      this.showLimitError()
      return;
    }
    this.removeInc(data);
    if (!this.exclusionList.includes(data)) {
      this.exclusionList.push(data);
    }

    this.removeChildExclusions(data);
    this.applyExclusionEffects(data);
    this.updateList();
  }

  removeChildExclusions(parentId: string): void {
    const children = this.getChildren(parentId);

    children.forEach(child => {

      const index = this.exclusionList.findIndex(id => id === child.id);
      if (index !== -1) {
        this.exclusionList.splice(index, 1);
      }
      this.removeChildExclusions(child.id);
    });
  }

  applyInclusionEffects(parentId: string): void {
    const children = this.getChildren(parentId);
    children.forEach(child => {
      this.hiddenIncludeNodes.add(child.id);
      this.applyInclusionEffects(child.id);
    });
  }

  applyExclusionEffects(parentId: string): void {
    const children = this.getChildren(parentId);
    children.forEach(child => {
      this.hiddenIncludeNodes.add(child.id);
      this.disabledExcludeNodes.add(child.id);
      this.applyExclusionEffects(child.id);
    });
  }

  getChildren(parentId: string): TreeNode[] {
    const flatNode = this.treeControl.dataNodes.find(node => node.id === parentId);
    if (flatNode) {
      return this.treeControl.dataNodes.filter(
        node => node.level === flatNode.level + 1 && this.isChildNode(flatNode, node)
      );
    }
    return [];
  }

  isChildNode(parentNode: ExampleFlatNode, node: ExampleFlatNode): boolean {
    return this.treeControl.getDescendants(parentNode).includes(node);
  }



  getDisplayName(id) {
    let idKeyLists = Object.keys(this.displayNameAndIdMap);
    let idNodeOneKeyLists = Object.keys(this.displayNameAndIdNodeOneMap);
    let idNodeTwoKeyLists = Object.keys(this.displayNameAndIdNodeTwoMap);
    let idNodeThreeKeyLists = Object.keys(this.displayNameAndIdNodeThreeMap);
    if (idKeyLists.includes(id)) {
      return this.displayNameAndIdMap[id];
    } else if (idNodeOneKeyLists.includes(id)) {
      return this.displayNameAndIdNodeOneMap[id];
    } else if (idNodeTwoKeyLists.includes(id)) {
      return this.displayNameAndIdNodeTwoMap[id];
    } else if (idNodeThreeKeyLists.includes(id)) {
      return this.displayNameAndIdNodeThreeMap[id];
    }
  }
  

  filterTree() {
    const searchValue = this.searchText.toLowerCase();
    this.filteredDataSource.data = this.filterNodes(
      this.dataSource.data,
      searchValue
    );
  }

  private filterNodes(nodes, searchValue: string) {
    return nodes.reduce((acc, node) => {
      const matchedChildren = node.children
        ? this.filterNodes(node.children, searchValue)
        : [];
      const isNodeMatched = node.name.toLowerCase().includes(searchValue);
      if (isNodeMatched || matchedChildren.length > 0) {
        this.treeControl.expand(node);
        acc.push({
          ...node,
          children: matchedChildren,
        });
      }
      return acc;
    }, []);
  }
 

  buildFirstLevelMap(data): Record<string, string> {
    const map: Record<string, string> = {};
    const mapOne: Record<string, string> = {};
    const mapTwo: Record<string, string> = {};
    const mapThree: Record<string, string> = {};
    const mapFour: Record<string, string> = {};
    data.forEach((item) => {
      map[item.id] = item.name;
      if (item.children && item.children.length > 0) {
        item.children.forEach((itemOne) => {
          mapOne[itemOne.id] = itemOne.name;
          if (itemOne.children && itemOne.children.length > 0) {
            itemOne.children.forEach((itemTwo) => {
              mapTwo[itemTwo.id] = itemTwo.name;
              if (itemTwo.children && itemTwo.children.length > 0) {
                itemTwo.children.forEach((itemThree) => {
                  mapThree[itemThree.id] = itemThree.name;
                  if (itemThree.children && itemThree.children.length > 0) {
                    itemThree.children.forEach((itemFour) => {
                      mapFour[itemFour.id] = itemFour.name;
                    })
                  }
                })
              }
            })
          }
        })
      }
    });
    this.displayNameAndIdNodeOneMap = mapOne
    this.displayNameAndIdNodeTwoMap = mapTwo
    this.displayNameAndIdNodeThreeMap = mapThree
    this.displayNameAndIdNodeFourMap = mapFour
    return map;
  }
  buildTree(data) {
    const root: TreeNode[] = [];
    const map: Record<string, string> = {};
    const mapOne: Record<string, string> = {};
    const mapTwo: Record<string, string> = {};
    const mapThree: Record<string, string> = {};
    const mapFour: Record<string, string> = {};

    data.forEach((item) => {
      const parts = item.displayName.slice(1).split('/').filter(Boolean);
      let currentLevel = root;
      const nodeId = item.targetingOptionId;

      parts.forEach((part, index) => {
        let existingNode = currentLevel.find((node) => node.name === part);

        if (!existingNode) {
          existingNode = { name: part, id: '', children: [] };
          currentLevel.push(existingNode);

    
          if (index === parts.length - 1) {
            if (index === 0) {
              map[nodeId] = existingNode.name;
            } else if (index === 1) {
              mapOne[nodeId] = existingNode.name;
            } else if (index === 2) {
              mapTwo[nodeId] = existingNode.name;
            } else if (index === 3) {
              mapThree[nodeId] = existingNode.name;
            } else if (index === 4) {
              mapFour[nodeId] = existingNode.name;
            }
          }
        }


        currentLevel = existingNode.children;


        if (index === parts.length - 1) {
          existingNode.id = nodeId;
        }
      });
    });

    this.displayNameAndIdMap = this.buildFirstLevelMap(root)

    return root;
  }
}