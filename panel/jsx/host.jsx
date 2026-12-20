/*
 * SocialGrab v0.5.2 - Premiere Pro side (ExtendScript)
 * Copyright (c) 2026 Abgeez. All rights reserved.
 * ES3 only: no let/const, no arrow functions, no template strings, no JSON needed.
 * Works on Premiere Pro 2019 (13.x) and newer.
 */

function SocialGrab_ping() {
    return "pong";
}

function SocialGrab_binType() {
    return (typeof ProjectItemType !== "undefined" && ProjectItemType.BIN) ? ProjectItemType.BIN : 2;
}

// Finds a bin by name in the project root, or creates it.
function SocialGrab_getBin(binName) {
    var root = app.project.rootItem;
    var BIN_TYPE = SocialGrab_binType();
    var i, item;

    for (i = 0; i < root.children.numItems; i++) {
        item = root.children[i];
        if (item && item.type === BIN_TYPE && item.name === binName) {
            return item;
        }
    }

    root.createBin(binName);

    // createBin() does not return the bin in every Premiere version, so search again.
    for (i = 0; i < root.children.numItems; i++) {
        item = root.children[i];
        if (item && item.type === BIN_TYPE && item.name === binName) {
            return item;
        }
    }
    return root; // fallback: import into the project root
}

function SocialGrab_normPath(p) {
    return String(p || "").replace(/\\/g, "/").toLowerCase();
}

// Finds the project item that was just imported from filePath.
function SocialGrab_findImported(bin, f) {
    var want = SocialGrab_normPath(f.fsName);
    var i, it, mp;

    for (i = bin.children.numItems - 1; i >= 0; i--) {
        it = bin.children[i];
        if (!it) { continue; }
        try {
            mp = it.getMediaPath ? it.getMediaPath() : "";
        } catch (e1) {
            mp = "";
        }
        if (mp && SocialGrab_normPath(mp) === want) {
            return it;
        }
    }

    // Fallback: match by file name (subtitle items may have no media path).
    var fileName = decodeURI(f.name);
    var baseName = fileName.replace(/\.[^\.]+$/, "");
    for (i = bin.children.numItems - 1; i >= 0; i--) {
        it = bin.children[i];
        if (it && (it.name === fileName || it.name === baseName)) {
            return it;
        }
    }
    return null;
}

// true if no clip on this track overlaps [startSec, endSec).
function SocialGrab_trackIsFree(track, startSec, endSec) {
    var c, clip;
    if (!track) { return false; }
    for (c = 0; c < track.clips.numItems; c++) {
        clip = track.clips[c];
        if (clip && clip.start.seconds < endSec && clip.end.seconds > startSec) {
            return false;
        }
    }
    return true;
}

// Puts the item on the active sequence at the playhead, on the first EMPTY track,
// so nothing already on the timeline is moved or overwritten.
// Returns one of: TL_OK, TL_NEWSEQ, TL_NO_SEQ, TL_NO_TRACK, TL_FAILED, TL_NO_CAPTION_API
function SocialGrab_placeOnTimeline(item, kind, durationSec, bin) {
    var seq = app.project.activeSequence;
    var k, before, track;

    if (!seq) {
        if (kind === "video" && app.project.createNewSequenceFromClips) {
            try {
                app.project.createNewSequenceFromClips(item.name, [item], bin);
                return "TL_NEWSEQ";
            } catch (eNew) {
                return "TL_NO_SEQ";
            }
        }
        return "TL_NO_SEQ";
    }

    var startSec = seq.getPlayerPosition().seconds;
    var endSec = (durationSec > 0) ? startSec + durationSec : startSec + 360000;

    if (kind === "subtitle") {
        if (!seq.createCaptionTrack) {
            return "TL_NO_CAPTION_API";
        }
        try {
            seq.createCaptionTrack(item, startSec);
            return "TL_OK";
        } catch (eCap) {
            return "TL_FAILED";
        }
    }

    if (kind === "audio") {
        for (k = 0; k < seq.audioTracks.numTracks; k++) {
            track = seq.audioTracks[k];
            if (SocialGrab_trackIsFree(track, startSec, endSec)) {
                before = track.clips.numItems;
                try { track.overwriteClip(item, startSec); } catch (eA) { return "TL_FAILED"; }
                return (track.clips.numItems > before) ? "TL_OK" : "TL_FAILED";
            }
        }
        return "TL_NO_TRACK";
    }

    // video: the video track AND the audio track with the same number must both be free
    var n = Math.min(seq.videoTracks.numTracks, seq.audioTracks.numTracks);
    for (k = 0; k < n; k++) {
        if (SocialGrab_trackIsFree(seq.videoTracks[k], startSec, endSec) &&
            SocialGrab_trackIsFree(seq.audioTracks[k], startSec, endSec)) {
            track = seq.videoTracks[k];
            before = track.clips.numItems;
            try { track.overwriteClip(item, startSec); } catch (eV) { return "TL_FAILED"; }
            return (track.clips.numItems > before) ? "TL_OK" : "TL_FAILED";
        }
    }
    return "TL_NO_TRACK";
}

// All text arguments come from encodeURIComponent() in main.js,
// so Amharic letters, quotes and backslashes arrive safely.
// Returns "OK", "OK|TL_xxx", "NO_PROJECT", "NO_FILE" or "ERR: <message>".
function SocialGrab_importFile(encodedPath, encodedBin, addToTimeline, kind, durationText) {
    try {
        if (!app || !app.project || !app.project.rootItem) {
            return "NO_PROJECT";
        }

        var filePath = decodeURIComponent(encodedPath);
        var binName = decodeURIComponent(encodedBin);
        var durationSec = parseFloat(durationText);
        if (isNaN(durationSec)) { durationSec = 0; }

        var f = new File(filePath);
        if (!f.exists) {
            return "NO_FILE";
        }

        var bin = SocialGrab_getBin(binName);
        var ok = app.project.importFiles([f.fsName], true, bin, false);
        if (ok === false) {
            return "ERR: importFiles returned false";
        }

        if (addToTimeline !== "1") {
            return "OK";
        }

        var item = SocialGrab_findImported(bin, f);
        if (!item) {
            return "OK|TL_FAILED";
        }
        return "OK|" + SocialGrab_placeOnTimeline(item, kind, durationSec, bin);
    } catch (e) {
        return "ERR: " + e.toString();
    }
}
