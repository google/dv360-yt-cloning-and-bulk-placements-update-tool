"""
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
"""

import time
import asyncio
import functools
from collections import OrderedDict
def timing_calculator(func):
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        start_time = time.time()
        result = func(*args, **kwargs)              # actual function execution
        end_time = time.time()
        print(f"Function---> {func.__name__} took  {end_time-start_time:.6f} seconds to execute")
        return result
    return wrapper

def timing_calculator_async(func):
    @functools.wraps(func)
    async def wrapper(*args, **kwargs):
        start_time = time.time()
        result_task = asyncio.create_task(  func(*args, **kwargs)  )   # coroutine function started executing
        result = await result_task    # waiting for task to finish
        end_time = time.time()
        print(f"Function---> {func.__name__} took  {end_time-start_time:.3f} seconds to execute")
        return result
    return wrapper

global_dict = {}
def custom_caching(func):
    global global_dict

    @functools.wraps(func)
    def wrapper(*args,**kwargs):
        print(f'inside wrapper of {func.__name__}')
        key = (func.__name__,) + args + tuple(kwargs.items())
        if key in global_dict:
            print('Data coming from Cache')
            return global_dict[key]
        else:
            print(f"key ' {key} ' is not in cache")
            response = func(*args,**kwargs)
            global_dict[key] = response
            # print('global_dict[key] =',global_dict[key])
            return response

    return wrapper


def advanced_caching(max_size=None, eviction_policy='LRU'):  # LRU and max_size with each decorated function
    def decorator(func):                                     # having their own separate cache
        cache = OrderedDict()

        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            key = (func.__name__,) + args + tuple(sorted(kwargs.items()))

            if key in cache:
                print('Data coming from cache')
                # Moving the accessed item to the end to reflect its most recent use
                if eviction_policy == 'LRU':
                    cache.move_to_end(key)
                return cache[key]
            else:
                result = func(*args, **kwargs)
                if max_size is not None and len(cache) >= max_size:
                    # Evicting items based on the eviction policy
                    if eviction_policy == 'LRU':
                        cache.popitem(last=False)  # Removing the least recently used item
                # Adding the new result to the cache
                cache[key] = result
                return result

        return wrapper

    return decorator