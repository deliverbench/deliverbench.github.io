"""Original score for the 84-second DeliverBench motion piece. No sampled audio."""
import sys
import numpy as np
import soundfile as sf
from scipy import signal

sr = 48000
rng = np.random.default_rng(117150)
n = sr * 84
song = np.zeros((n, 2))
send = np.zeros_like(song)
tau = np.pi * 2


def amp(t, a, d):
    return (1 - np.exp(-t/a)) * np.exp(-t/d)


def mix(start, sound, vol, pan=0.0, room=0.3):
    k = round(start * sr)
    if k >= n:
        return
    if k < 0:
        sound = sound[-k:]
        k = 0
    sound = sound[:n-k]
    r = min(len(sound), int(sr*.04))
    sound[-r:] *= np.linspace(1,0,r)
    lr = (sound * vol)[:,None] * np.sqrt([1-pan,1+pan])
    song[k:k+len(sound)] += lr
    if room:
        send[k:k+len(sound)] += lr*room


def tone(start, midi, voice, value, pan=0, length=3):
    t = np.arange(round(sr*length))/sr
    fq = 440*2**((midi-69)/12)
    p = t*tau*fq
    if voice == 'keys':
        sound = (np.sin(p+.14*np.sin(p*2.001)*np.exp(-t*5)) + .24*np.sin(2.001*p+.1)*np.exp(-t*2) +
                 .13*np.sin(3.004*p)*np.exp(-t*6) + .17*np.sin(.997*p))*amp(t,.007,.67)
        mix(start,sound,value,pan,.4)
    if voice == 'pad':
        sound = (.6*np.sin(p)+.26*np.sin(p*.996)+.24*np.sin(p*1.003)+.065*np.sin(2.002*p))
        env = np.sin(np.pi*t/length)**1.7
        mix(start,sound*env,value,pan,.42)
    if voice == 'glass':
        env = amp(t,.003,.49)
        sound = (np.sin(p+.48*np.sin(p*1.004)*np.exp(-t*6))+
                 .20*np.sin(2.008*p)*np.exp(-t*9)+.14*np.sin(3.06*p)*np.exp(-t*12))*env
        mix(start,sound,value,pan,.34)
    if voice == 'bass':
        env = amp(t,.014,1.22) * np.clip((length-t)*6,0,1)
        sound = np.sin(p)+.23*np.sin(2*p)+.1*np.sin(3*p)*np.exp(-4*t)
        mix(start,sound*env,value,0,.025)


def air(start, length=.68, vol=.024, high=3200, pan=0):
    t=np.arange(round(sr*length))/sr
    noise = rng.standard_normal(len(t))
    sos=signal.butter(2,[high*.16,high],btype='bandpass',fs=sr,output='sos')
    env = np.sin(np.pi*t/length)**2
    mix(start,signal.sosfilt(sos,noise)*env,vol,pan,.44)


def hit(start,kind,vol):
    t=np.arange(round(sr*.52))/sr
    if kind=='low':
        mix(start,np.sin(tau*(49*t+1.65*(1-np.exp(-t*64))))*amp(t,.002,.094),vol,0,0)
    if kind=='tick':
        s=np.sin(t*tau*1365)+.6*np.sin(t*tau*1814)
        mix(start,s*amp(t,.0006,.009),vol,rng.uniform(-.4,.4),.16)
    if kind=='snap':
        sound=signal.sosfilt(signal.butter(3,[1200,5000],fs=sr,btype='bandpass',output='sos'),rng.standard_normal(len(t)))
        mix(start,sound*amp(t,.001,.025),vol,.18,.12)
    if kind=='hats':
        noise=signal.sosfilt(signal.butter(3,[6000,10200],fs=sr,btype='bandpass',output='sos'),rng.standard_normal(len(t)))
        mix(start,noise*amp(t,.001,.026),vol,rng.uniform(-.5,.5),.04)

# Bass, fifth, inner voices, two top notes. Four seconds per harmony.
changes = [
 (38,50,57,61,64,66,69), (33,52,57,59,61,64,69), (35,50,54,57,61,66,69), (40,52,56,59,62,64,71),
 (38,50,54,61,64,66,69), (42,52,57,61,66,68,73), (35,50,57,61,62,66,69), (40,52,57,59,62,64,71),
 (38,50,57,61,64,66,69), (33,52,57,59,61,64,69), (42,52,57,61,66,68,73), (40,52,56,59,62,64,71),
 (35,50,54,57,61,66,69), (38,50,57,61,64,66,69), (33,52,57,59,61,64,69), (40,52,56,59,62,64,71),
 (42,52,57,61,66,68,73), (38,50,57,61,64,66,69), (35,50,54,57,61,66,69), (40,52,57,59,62,64,71),
 (33,52,57,59,61,64,69)]
phrases=[
 [(0,1),(.5,3),(.75,4),(1.5,5),(2.25,3),(2.75,4),(3.5,2)],
 [(0,2),(.75,5),(1.25,4),(2.0,3),(2.75,2),(3.25,3),(3.75,1)],
 [(0,2),(.25,3),(1,5),(1.75,3),(2.25,4),(2.5,5),(3,4)],
 [(0,1),(.5,3),(1.25,4),(1.75,5),(2,6),(3,4),(3.5,2)]]
for b,c in enumerate(changes):
    start=b*4
    for i in range(1,6):
        tone(start-.84+i*.022,c[i],'pad',.033+i*.001,(-1)**i*.47,5.5)
    if 0<b<20:
        tone(start,c[0],'bass',.127,0,1.82)
        tone(start+2,c[0] if b%2 else c[0]+7,'bass',.082,0,1.84)
    else:
        tone(start,c[0],'bass',.11,0,3.8)
    for j,(beat,idx) in enumerate(phrases[(b+(b//6))%4]):
        if (b in (0,3,10,15) and j%2) or (b==20 and j>2): continue
        tone(start+beat+.009*rng.random(),c[idx],'keys',rng.uniform(.046,.081),(-1)**idx*.18)
    if b in [0,2,4,5,8,12,13,16,17,18,20]:
        for t,h in [(0,5),(.75,4),(1.25,3),(2.5,6)]:
            if b==20 and t>1: continue
            tone(start+t+.018,c[h]+12,'glass',.033,(-1)**h*.32)
    if 2<=b<19 and b not in [10,15]:
        for j in ([0,2] if b<4 else [0,1.5,2,3.25]):
            hit(start+j,'low',.090 if j%1 else .115)
        for j in [1,3]:
            hit(start+j,'snap',.077)
            hit(start+j+.022,'tick',.011)
        for j in range(8):
            hit(start+.5*j+.252,'hats',.024+(.022 if j%2 else .005))
    if b==20:
        for i,v in enumerate([57,61,64,71,81]):
            tone(start+.09*i,v,'keys',.065,.13,4)
for j in [0.6,8,16,26,38,50,62,72,80]:
    air(j-.65,.98,.038,2250,-.24)
    air(j-.30,.56,.026,4600,.45)
    if j>1: hit(j,'low',.119)
for j in [9.2,9.56,9.92,10.28,10.64,11.0,11.36,17.3,19.6,28,30,32,34,36,40,42,44,46,48,53,55,57,59,64,66,69,73.7]:
    hit(j,'tick',.021)
    air(j-.09,.16,.014,3400,.21)

# Stereo room and quiet alternating eighth-note echoes.
for ch in (0,1):
    t=np.arange(int(sr*2.3))/sr
    impulse=rng.standard_normal(len(t))*amp(t,.022,.39)
    impulse=signal.sosfilt(signal.butter(2,[150,4800],fs=sr,btype='bandpass',output='sos'),impulse)
    impulse*=.51/np.linalg.norm(impulse)
    song[:,ch]+=signal.fftconvolve(send[:,ch],impulse)[:n]
    for j in (1,2,3):
        k=int(sr*(.375*j+.006*ch))
        song[k:,ch]+=send[:-k,1-ch]*(.29**j)
song=signal.sosfilt(signal.butter(2,28,btype='highpass',fs=sr,output='sos'),song,axis=0)
song[:int(.38*sr)]*=np.linspace(0,1,int(.38*sr))[:,None]
song[-2*sr:]*=np.linspace(1,0,2*sr)[:,None]**1.7
song=np.tanh(song*1.8)
song*=.79/np.max(np.abs(song))
sf.write(sys.argv[1],song,sr,subtype="PCM_24")
print('84 s original composition. RMS dB',20*np.log10(np.sqrt(np.mean(song**2))))
