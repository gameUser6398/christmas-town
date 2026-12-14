"""Prepare original recordings: fixed gain, peak headroom, no synthesized music.
Run on macOS: python3 tools/prepare_radio_audio.py
"""
import hashlib, json, math, struct, subprocess, tempfile, wave
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
TRIMS = {'borrowed_cat': 4.0, 'zaifeixing': 2.0, 'love_119': 0, 'tokyo_miao': 0, 'montagem_miau': 0}
def read_pcm(p):
    b=p.read_bytes(); i=12; data=b''
    while i+8<=len(b):
        tag=b[i:i+4]; n=struct.unpack_from('<I',b,i+4)[0]; c=b[i+8:i+8+n]
        if tag==b'fmt ': _,channels,rate,_,_,bits=struct.unpack_from('<HHIIHH',c)
        if tag==b'data': data=c
        i+=8+n+(n%2)
    assert bits==16
    return list(struct.unpack('<'+'h'*(len(data)//2),data)),rate,channels
report=[]
with tempfile.TemporaryDirectory(prefix='christmas-radio-') as tmp:
    for name,trim in TRIMS.items():
        original=ROOT/'assets/audio'/f'{name}.m4a'
        decoded=Path(tmp)/f'{name}.wav'
        subprocess.run(['afconvert','-f','WAVE','-d','LEI16',str(original),str(decoded)],check=True)
        samples,rate,channels=read_pcm(decoded)
        samples=samples[round(trim*rate)*channels:]
        rms=math.sqrt(sum(x*x for x in samples)/len(samples)); peak=max(abs(x) for x in samples)
        gain=min(32768*10**(-21/20)/rms,32767*10**(-1.5/20)/peak)
        leveled=[round(x*gain) for x in samples]
        pcm=Path(tmp)/f'{name}-leveled.wav'
        with wave.open(str(pcm),'wb') as w:
            w.setnchannels(channels);w.setsampwidth(2);w.setframerate(rate)
            w.writeframes(struct.pack('<'+'h'*len(leveled),*leveled))
        output=ROOT/'assets/audio/leveled'/f'{name}.m4a'
        subprocess.run(['afconvert','-f','m4af','-d','aac','-b','128000','-q','127',str(pcm),str(output)],check=True)
        # Decode the encoded delivery file, not just the intermediate PCM.
        checked=Path(tmp)/f'{name}-checked.wav'
        subprocess.run(['afconvert','-f','WAVE','-d','LEI16',str(output),str(checked)],check=True)
        actual,_,_=read_pcm(checked)
        actual_rms=math.sqrt(sum(x*x for x in actual)/len(actual))
        item={'id':name,'source_sha256':hashlib.sha256(original.read_bytes()).hexdigest(),
              'output_sha256':hashlib.sha256(output.read_bytes()).hexdigest(),'source_trim_seconds':trim,'duration_seconds':round(len(actual)/rate/channels,3),
              'gain_db':round(20*math.log10(gain),2),'output_rms_db':round(20*math.log10(actual_rms/32768),2),
              'output_peak_db':round(20*math.log10(max(abs(x) for x in actual)/32768),2)}
        report.append(item);print(item)
(ROOT/'assets/audio/leveled/manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
