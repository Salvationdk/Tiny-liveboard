import asyncio
import importlib.util
from datetime import datetime, timedelta, timezone
from pathlib import Path
import io
import pytest

BASE=Path(__file__).resolve().parents[1]/'custom_components'/'tiny_liveboard'
def load(name):
    spec=importlib.util.spec_from_file_location(name,BASE/(name+'.py'))
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod

def test_dmi_filters_invalid_locations_and_timestamps():
    dmi=load('dmi');now=datetime.now(timezone.utc)
    def row(value,lat=55.5,age=0):
        return {'properties':{'parameterId':'temp_dry','stationId':'a','value':value,'observed':(now-timedelta(seconds=age)).isoformat()},'geometry':{'coordinates':[12,lat]}}
    assert dmi.nearest_observation([row(9,float('nan')),row(8,age=-1),row(7,age=7201),row(0)],55.5,12,'temp_dry',now)['value']==0
    assert asyncio.run(dmi.DMIClient(None).observations(None,12))=={}

def test_dmi_partial_cache_and_malformed_payload():
    dmi=load('dmi');dmi.PARAMETERS=('temp_dry','humidity');calls=[]
    class Response:
        async def __aenter__(self):return self
        async def __aexit__(self,*args):pass
        def raise_for_status(self):pass
        async def json(self,**kwargs):return {'features':None}
    class Session:
        def get(self,*args,**kwargs):
            assert kwargs["allow_redirects"] is False
            calls.append(kwargs);return Response()
    async def run():
        client=dmi.DMIClient(Session());assert await client.observations(55.5,12)=={}
        assert all(row is None for _, row in client.cache[(55.5,12)].values())
        assert dmi.RETRY_SECONDS==60
        assert await client.observations(55.5,12)=={};assert len(calls)==2
    asyncio.run(run())

def test_radar_real_hdf5_render_and_missing_layer():
    import h5py
    import numpy as np
    from PIL import Image
    radar=load('radar_render');buf=io.BytesIO()
    with h5py.File(buf,'w') as f:
        w=f.create_group('where');w.attrs['projdef']='+proj=longlat +datum=WGS84'
        for k,x,y in [('LL',10,54),('UL',10,56),('UR',13,56),('LR',13,54)]:w.attrs[k+'_lon']=x;w.attrs[k+'_lat']=y
        g=f.create_group('dataset1/data1');a=g.create_group('what').attrs
        for k,v in dict(quantity='DBZH',gain=1,offset=0,nodata=255,undetect=0).items():a[k]=v
        g.create_dataset('data',data=np.array([[0,15],[255,65]],dtype='uint8'))
    png,meta=radar.render_scan(buf.getvalue());im=Image.open(io.BytesIO(png))
    assert im.size==(2,2) and meta['quantity']=='dBZ'
    assert im.getpixel((0,0))[3]==0 and im.getpixel((1,1))[3]>0
    with pytest.raises(Exception):radar.render_scan(b'not hdf5')

def test_catalog_filters_and_marks_stale_frames():
    radar=load('radar');stamp=datetime.now(timezone.utc)-timedelta(minutes=10);scan='dk.com.'+stamp.strftime('%Y%m%d%H%M')+'.500_max.h5'
    row={'id':scan,'properties':{'datetime':stamp.isoformat()},'asset':{'data':{'href':radar.BASE+'/download/'+scan}}}
    class Response:
        async def __aenter__(self):return self
        async def __aexit__(self,*args):pass
        def raise_for_status(self):pass
        async def json(self,**kwargs):return {'features':[row,{**row,'id':'invalid'}, {**row,'asset':{'data':{'href':'https://example.org'}}}]}
    class Session:
        def get(self,*args,**kwargs):
            assert kwargs["allow_redirects"] is False
            return Response()
    async def run():
        catalog=radar.RadarCatalog(Session());frames=await catalog.frames();assert len(frames)==1 and frames[0]['id']==scan
        assert catalog.stale_frames()[0]['stale'] is True
        catalog.updated-=7201;assert catalog.stale_frames()==[]
    asyncio.run(run())

def test_dmi_successful_parameter_not_reloaded_on_partial_retry():
    dmi=load('dmi');dmi.PARAMETERS=('temp_dry','humidity');calls=[]
    class Response:
        def __init__(self,parameter):self.parameter=parameter
        async def __aenter__(self):return self
        async def __aexit__(self,*args):pass
        def raise_for_status(self):pass
        async def json(self,**kwargs):
            if self.parameter=='humidity':return {'features':[]}
            return {'features':[{'properties':{'parameterId':'temp_dry','stationId':'a','value':2,'observed':datetime.now(timezone.utc).isoformat()},'geometry':{'coordinates':[12,55.5]}}]}
    class Session:
        def get(self,*args,**kwargs):
            parameter=kwargs['params']['parameterId'];calls.append(parameter);return Response(parameter)
    async def run():
        client=dmi.DMIClient(Session());assert (await client.observations(55.5,12))['temp_dry']['value']==2
        stamp,_=client.cache[(55.5,12)]['humidity'];client.cache[(55.5,12)]['humidity']=(stamp-61,None)
        assert (await client.observations(55.5,12))['temp_dry']['value']==2
        assert calls.count('temp_dry')==1 and calls.count('humidity')==2
    asyncio.run(run())

def test_lightning_invalid_payload_returns_unavailable_and_caches_failure():
    lightning=load('lightning');calls=[]
    class Response:
        async def __aenter__(self):return self
        async def __aexit__(self,*args):pass
        def raise_for_status(self):pass
        async def json(self,**kwargs):return {'features':None}
    class Session:
        def get(self,*args,**kwargs):
            assert kwargs["allow_redirects"] is False
            calls.append(1);return Response()
    async def run():
        client=lightning.Lightning(Session());assert (await client.observations())['unavailable']
        assert (await client.observations())['observations']==[];assert len(calls)==1
    asyncio.run(run())
