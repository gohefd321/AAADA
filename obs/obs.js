'use strict';
/* 관찰일지 (ANOMALY WATCH) — hidden CCTV observation game. Model block + runtime (runtime appended below). */
const OBS_DURATION = 600000;
const OBS_CAUGHT = { freeze: 1200, hand: 1200, black: 600, frames: 36 };
const OBS_VIDEO = { fps: 25, rw: 480, rh: 270, upW: 960, upH: 540, levels: 32, blocks: 8, ghost: 0.18,
  lumaNoise: 10, blockJitter: 4, chromaShift: 1, stutterGap: [7000, 11000], stutterDur: 500, stutterFps: 20 };
const OBS_MAPS = [
  { id: 'nuclear',  name: '동균 원자력 발전소', cams: ['제어실', '원자로 홀', '터빈 홀', '복도'], count: 32, patienceMul: 1.0 },
  { id: 'hospital', name: '어몽병원',         cams: ['병실', '복도', '수술실', '영안실'],       count: 36, patienceMul: 0.88 },
  { id: 'school',   name: '청담고등학교',     cams: ['교실', '복도', '체육관', '화장실'],       count: 40, patienceMul: 0.78 }
];
const OBS_TIER_BASE = { 1: 26000, 2: 19000, 3: 13500 };
const OBS_MIN_PATIENCE = 7000;
const OBS_CLOCK = { startSec: 22 * 3600, endSec: 6 * 3600, rate: 48 }; // 22:00:00 → 06:00:00 (game seconds per real second)
const OBS_REPORT = { delay: 4000, cdOk: 1500, cdWrong: 9000 };
const OBS_CATS = [
  { id: 'move', label: '움직임' }, { id: 'gone', label: '사라짐' }, { id: 'new', label: '생김' },
  { id: 'change', label: '바뀜' }, { id: 'cam', label: '카메라' }, { id: 'sound', label: '소리' }
];
const OBS_QUIET_TAIL = 32000;
const OBS_REQUIRED = {
  nuclear:  ['grow_chair', 'nuc_whisper', 'nuc_ramen', 'nuc_fig_reactor'],
  hospital: ['grow_chair', 'hos_whisper', 'hos_ramen', 'hos_kim_morgue'],
  school:   ['grow_chair', 'sch_whisper', 'sch_ramen', 'sch_kim_gym']
};
const OBS_KINDS = ['toggle','move','swap','lamp','figure','hand','spin','grow','whisper','ramen','tilt','sit','clone','sound'];
const OBS_STORIES = [
  ['야간 근무 일지, 삼십구 쪽.', '김로이 씨는 제어실에 없었다.', '하지만 계기판은 그를 보고 있었다.'],
  ['입원 기록, 이름 김로이.', '담당 의사는 그를 본 적이 없다고 했다.', '병실 벽에 그 이름이 남아 있었다.'],
  ['학생부, 삼학년 이반.', '김로이의 사진만 지워지지 않는다.', '교무실은 그를 졸업생으로 기억한다.']
];
const OBS_MESSAGES = { close: 'ryObs:close', done: 'ryObs:done' };
const OBS_BTN = { CAM_W: 150, CAM_H: 54, CAM_Y: 474, CAM_X0: 159, CAM_GAP: 14 };

const OBS_ANOM = {
  nuclear: [
    { id: 'nuc_gauge_spin', tier: 1, cams: [0], kind: 'spin', arg: { prop: 'gaugeNeedles', axis: 'z', speed: 2.4 } },
    { id: 'nuc_warn_lamp', tier: 1, cams: [0], kind: 'lamp', arg: { prop: 'lamp_warn', color: 0xff2a1a, on: true } },
    { id: 'nuc_cone', tier: 1, cams: [2], kind: 'toggle', arg: { prop: 'cone', on: true } },
    { id: 'nuc_steam', tier: 1, cams: [1], kind: 'sound', arg: { prop: 'steamA', on: true, sfx: 'steam' } },
    { id: 'nuc_door_ajar', tier: 1, cams: [3], kind: 'move', arg: { prop: 'doorA', rotY: 0.75 } },
    { id: 'grow_chair', tier: 1, cams: [0], kind: 'grow', arg: { prop: 'chair_ctrl' } },
    { id: 'nuc_flicker', tier: 1, cams: [2, 3], kind: 'lamp', arg: { lights: 'flicker' } },
    { id: 'nuc_chair_turn', tier: 1, cams: [0], kind: 'move', arg: { prop: 'chair_ctrl', rotY: 0.55 } },
    { id: 'nuc_helmet', tier: 1, cams: [0], kind: 'clone', arg: { prop: 'helmet' } },
    { id: 'nuc_doorB', tier: 1, cams: [3], kind: 'move', arg: { prop: 'doorB', rotY: -0.7 } },
    { id: 'nuc_valve_spin', tier: 1, cams: [1], kind: 'spin', arg: { prop: 'valve', axis: 'z', speed: 1.1 } },
    { id: 'nuc_monitor_static', tier: 2, cams: [0], kind: 'swap', arg: { mat: 'screen_wall', tex: 'static' } },
    { id: 'nuc_clock_back', tier: 2, cams: [0], kind: 'spin', arg: { prop: 'clockHands', axis: 'z', speed: -1.6 } },
    { id: 'nuc_pipe_leak', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'leakPlane', on: true } },
    { id: 'nuc_fig_ctrl', tier: 2, cams: [0], kind: 'figure', arg: { prop: 'fig_kim_ctrl' } },
    { id: 'nuc_hand_ctrl', tier: 2, cams: [0], kind: 'hand', arg: { prop: 'hand_ctrl' } },
    { id: 'nuc_ramen', tier: 2, cams: [3], kind: 'ramen', arg: {} },
    { id: 'nuc_whisper', tier: 2, cams: [0, 1, 2, 3], kind: 'whisper', arg: { story: 0 } },
    { id: 'nuc_chair_shift', tier: 2, cams: [0], kind: 'move', arg: { prop: 'chair_ctrl', pos: [0.75, 0, 0.25] } },
    { id: 'nuc_chair_corr', tier: 2, cams: [3], kind: 'clone', arg: { prop: 'chair_corr' } },
    { id: 'nuc_screen_flat', tier: 2, cams: [0], kind: 'swap', arg: { mat: 'screen_wall', tex: 'flat' } },
    { id: 'nuc_clock_fast', tier: 2, cams: [0], kind: 'spin', arg: { prop: 'clockHands', axis: 'z', speed: 0.7 } },
    { id: 'nuc_photo_kim', tier: 2, cams: [0], kind: 'swap', arg: { mat: 'photo_ctrl', tex: 'kim' } },
    { id: 'nuc_hand_reactor', tier: 2, cams: [1], kind: 'hand', arg: { prop: 'hand_reactor' } },
    { id: 'nuc_extra_door', tier: 3, cams: [3], kind: 'clone', arg: { prop: 'extraDoor' } },
    { id: 'nuc_floor_open', tier: 3, cams: [1], kind: 'toggle', arg: { prop: 'floorHole', on: true } },
    { id: 'nuc_fig_reactor', tier: 3, cams: [1], kind: 'figure', arg: { prop: 'fig_kim_reactor' } },
    { id: 'nuc_fig_ctrl2', tier: 3, cams: [0], kind: 'figure', arg: { prop: 'fig_kim_ctrl2' } },
    { id: 'nuc_mug_move', tier: 1, cams: [0], kind: 'move', arg: { prop: 'mug_ctrl', pos: [0.4, 0, 0.3] } },
    { id: 'nuc_fan_spin', tier: 1, cams: [0], kind: 'spin', arg: { prop: 'fan_ctrl', axis: 'z', speed: 2.4 } },
    { id: 'nuc_book_gone', tier: 1, cams: [0], kind: 'toggle', arg: { prop: 'book_ctrl', on: false } },
    { id: 'nuc_book_turn', tier: 1, cams: [0], kind: 'move', arg: { prop: 'book_ctrl', rotY: 0.9 } },
    { id: 'nuc_bin_move', tier: 1, cams: [0], kind: 'move', arg: { prop: 'bin_ctrl', pos: [0.6, 0, 0.35] } },
    { id: 'nuc_barrel_move', tier: 1, cams: [1], kind: 'move', arg: { prop: 'barrel_hall', pos: [0.75, 0, 0.45] } },
    { id: 'nuc_crate_turn', tier: 1, cams: [1], kind: 'move', arg: { prop: 'crate_hall', rotY: 0.7 } },
    { id: 'nuc_toolbox_turn', tier: 1, cams: [2], kind: 'move', arg: { prop: 'toolbox_t', rotY: 1.0 } },
    { id: 'nuc_mop_turn', tier: 1, cams: [3], kind: 'move', arg: { prop: 'mop', rotY: 0.7 } },
    { id: 'nuc_box_move', tier: 1, cams: [3], kind: 'move', arg: { prop: 'box_corr', pos: [0.55, 0, 0.3] } },
    { id: 'nuc_mug_gone', tier: 2, cams: [0], kind: 'toggle', arg: { prop: 'mug_ctrl', on: false } },
    { id: 'nuc_posterN_slide', tier: 2, cams: [0], kind: 'move', arg: { prop: 'poster_n', pos: [0, -0.25, 0] } },
    { id: 'nuc_barrel_gone', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'barrel_hall', on: false } },
    { id: 'nuc_postK_hall', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'posterK_hall', on: false } },
    { id: 'nuc_fanbig_spin', tier: 2, cams: [2], kind: 'spin', arg: { prop: 'fan_big', axis: 'z', speed: 2.0 } },
    { id: 'nuc_postcorr_gone', tier: 2, cams: [3], kind: 'toggle', arg: { prop: 'poster_corr', on: false } }
  ],
  hospital: [
    { id: 'hos_curtain', tier: 1, cams: [0], kind: 'toggle', arg: { prop: 'curtain', on: false } },
    { id: 'hos_iv_dark', tier: 1, cams: [0], kind: 'swap', arg: { mat: 'ivBag', tex: 'dark' } },
    { id: 'hos_wheelchair', tier: 1, cams: [1], kind: 'move', arg: { prop: 'wheelchair', pos: [0.9, 0, 0.4], rotY: 1.1 } },
    { id: 'hos_flicker', tier: 1, cams: [1, 3], kind: 'lamp', arg: { lights: 'flicker' } },
    { id: 'hos_spill', tier: 1, cams: [1], kind: 'toggle', arg: { prop: 'spill', on: true } },
    { id: 'hos_wet_sign', tier: 1, cams: [1], kind: 'toggle', arg: { prop: 'wetSign', on: true } },
    { id: 'hos_tray', tier: 1, cams: [2], kind: 'move', arg: { prop: 'trayKit', rotY: 0.9, pos: [0.35, 0, 0] } },
    { id: 'grow_chair', tier: 1, cams: [0], kind: 'grow', arg: { prop: 'chair_wait' } },
    { id: 'hos_bed_moved', tier: 1, cams: [0], kind: 'move', arg: { prop: 'bedA', pos: [0.7, 0, 0] } },
    { id: 'hos_chair_move', tier: 1, cams: [0], kind: 'move', arg: { prop: 'chair_wait', pos: [0.55, 0, -0.15] } },
    { id: 'hos_chair_turn', tier: 1, cams: [0], kind: 'move', arg: { prop: 'chair_wait', rotY: 0.95 } },
    { id: 'hos_wheel_far', tier: 1, cams: [1], kind: 'move', arg: { prop: 'wheelchair', pos: [-0.9, 0, -1.2] } },
    { id: 'hos_wheel_turn', tier: 1, cams: [1], kind: 'move', arg: { prop: 'wheelchair', rotY: -1.5 } },
    { id: 'hos_medcart', tier: 1, cams: [0], kind: 'clone', arg: { prop: 'medCart' } },
    { id: 'hos_monitor_flat', tier: 2, cams: [2], kind: 'swap', arg: { mat: 'screen_vitals', tex: 'flat' } },
    { id: 'hos_lamp_swing', tier: 2, cams: [2], kind: 'spin', arg: { prop: 'surgicalLamp', axis: 'x', speed: 0.9, amp: 0.16 } },
    { id: 'hos_body_sit', tier: 2, cams: [0], kind: 'sit', arg: { prop: 'bodyB' } },
    { id: 'hos_kim_corridor', tier: 2, cams: [1], kind: 'figure', arg: { prop: 'fig_kim_corridor' } },
    { id: 'hos_hand_ward', tier: 2, cams: [0], kind: 'hand', arg: { prop: 'hand_ward' } },
    { id: 'hos_ramen', tier: 2, cams: [1], kind: 'ramen', arg: {} },
    { id: 'hos_whisper', tier: 2, cams: [0, 1, 2, 3], kind: 'whisper', arg: { story: 1 } },
    { id: 'hos_bed_moved2', tier: 2, cams: [0], kind: 'move', arg: { prop: 'bedA', pos: [-0.5, 0, 0.35] } },
    { id: 'hos_body_appear', tier: 2, cams: [0], kind: 'clone', arg: { prop: 'bodyB' } },
    { id: 'hos_monitor_noise', tier: 2, cams: [2], kind: 'swap', arg: { mat: 'screen_vitals', tex: 'static' } },
    { id: 'hos_clock_spin', tier: 2, cams: [2], kind: 'spin', arg: { prop: 'clockHands', axis: 'z', speed: 0.9 } },
    { id: 'hos_tray_move2', tier: 2, cams: [2], kind: 'move', arg: { prop: 'trayKit', pos: [-0.55, 0, 0.3] } },
    { id: 'hos_chair_extra', tier: 2, cams: [2], kind: 'clone', arg: { prop: 'chair_extra' } },
    { id: 'hos_doorB', tier: 2, cams: [1], kind: 'move', arg: { prop: 'doorB', rotY: -0.6 } },
    { id: 'hos_drawer_open', tier: 3, cams: [3], kind: 'move', arg: { prop: 'drawerA', pos: [0, 0, 0.55] } },
    { id: 'hos_kim_morgue', tier: 3, cams: [3], kind: 'figure', arg: { prop: 'fig_kim_morgue' } },
    { id: 'hos_window_face', tier: 3, cams: [0], kind: 'figure', arg: { prop: 'fig_window_face' } },
    { id: 'hos_drawerB', tier: 3, cams: [3], kind: 'move', arg: { prop: 'drawerB', pos: [0, 0, 0.42] } },
    { id: 'hos_kim_corridor2', tier: 3, cams: [1], kind: 'figure', arg: { prop: 'fig_kim_corridor2' } },
    { id: 'hos_flower_move', tier: 1, cams: [0], kind: 'move', arg: { prop: 'flower', pos: [0.4, 0, 0.3] } },
    { id: 'hos_flower_gone', tier: 1, cams: [0], kind: 'toggle', arg: { prop: 'flower', on: false } },
    { id: 'hos_trayBed_turn', tier: 1, cams: [0], kind: 'move', arg: { prop: 'mealTray', rotY: 0.9 } },
    { id: 'hos_cart_move', tier: 1, cams: [1], kind: 'move', arg: { prop: 'supplyCart', pos: [0.7, 0, 0.6] } },
    { id: 'hos_basin_move', tier: 1, cams: [2], kind: 'move', arg: { prop: 'basinStand', pos: [0.5, 0, 0.35] } },
    { id: 'hos_o2_turn', tier: 1, cams: [2], kind: 'move', arg: { prop: 'o2tank', rotY: 0.8 } },
    { id: 'hos_clip_move', tier: 1, cams: [3], kind: 'move', arg: { prop: 'clipboard', rotY: 0.8, pos: [0.15, 0, 0.18] } },
    { id: 'hos_clockWard', tier: 2, cams: [0], kind: 'spin', arg: { prop: 'clockWard', axis: 'z', speed: 1.2 } },
    { id: 'hos_posterH_slide', tier: 2, cams: [0], kind: 'move', arg: { prop: 'poster_h', pos: [0, -0.25, 0] } },
    { id: 'hos_cart_gone', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'supplyCart', on: false } },
    { id: 'hos_fireBox_gone', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'fireBox', on: false } },
    { id: 'hos_hand_corr', tier: 2, cams: [1], kind: 'hand', arg: { prop: 'hand_corr' } },
    { id: 'hos_posterHc_gone', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'posterH_corr', on: false } },
    { id: 'hos_o2_gone', tier: 2, cams: [2], kind: 'toggle', arg: { prop: 'o2tank', on: false } },
    { id: 'hos_gurney2_move', tier: 2, cams: [3], kind: 'move', arg: { prop: 'gurney2', pos: [0.55, 0, 0.35] } },
    { id: 'hos_postK_morgue', tier: 2, cams: [3], kind: 'toggle', arg: { prop: 'posterK_morgue', on: false } }
  ],
  school: [
    { id: 'sch_desk_shift', tier: 1, cams: [0], kind: 'move', arg: { prop: 'deskRowC', pos: [0.55, 0, 0] } },
    { id: 'sch_flicker', tier: 1, cams: [1, 3], kind: 'lamp', arg: { lights: 'flicker' } },
    { id: 'sch_trophy', tier: 1, cams: [1], kind: 'move', arg: { prop: 'trophy', rotY: 1.6 } },
    { id: 'sch_wet_sign', tier: 1, cams: [3], kind: 'toggle', arg: { prop: 'wetSign', on: true } },
    { id: 'sch_hoop', tier: 1, cams: [2], kind: 'spin', arg: { prop: 'hoop', axis: 'z', speed: 0.7, amp: 0.12 } },
    { id: 'grow_chair', tier: 1, cams: [0], kind: 'grow', arg: { prop: 'chair_student' } },
    { id: 'sch_extinguisher', tier: 1, cams: [1], kind: 'move', arg: { prop: 'extinguisher', pos: [0.6, 0, 0.2] } },
    { id: 'sch_ball', tier: 1, cams: [2], kind: 'toggle', arg: { prop: 'ball', on: true } },
    { id: 'sch_trophy_turn', tier: 1, cams: [1], kind: 'move', arg: { prop: 'trophy', rotY: 0.7 } },
    { id: 'sch_book_extra', tier: 1, cams: [0], kind: 'clone', arg: { prop: 'book_extra' } },
    { id: 'sch_chair_corr', tier: 1, cams: [1], kind: 'clone', arg: { prop: 'chair_corr_s' } },
    { id: 'sch_trash_move', tier: 1, cams: [3], kind: 'move', arg: { prop: 'trash', pos: [-0.7, 0, 0.35] } },
    { id: 'sch_chalk', tier: 2, cams: [0], kind: 'swap', arg: { mat: 'blackboard', tex: 'chalk' } },
    { id: 'sch_clock_back', tier: 2, cams: [0], kind: 'spin', arg: { prop: 'clockHands', axis: 'z', speed: -1.6 } },
    { id: 'sch_kim_seat', tier: 2, cams: [0], kind: 'figure', arg: { prop: 'fig_kim_seat' } },
    { id: 'sch_locker_open', tier: 2, cams: [1], kind: 'move', arg: { prop: 'lockerD', rotY: 1.2 } },
    { id: 'sch_notice', tier: 2, cams: [1], kind: 'swap', arg: { mat: 'noticePhoto', tex: 'kim' } },
    { id: 'sch_kim_corridor', tier: 2, cams: [1], kind: 'figure', arg: { prop: 'fig_kim_corridor' } },
    { id: 'sch_ramen', tier: 2, cams: [0], kind: 'ramen', arg: {} },
    { id: 'sch_whisper', tier: 2, cams: [0, 1, 2, 3], kind: 'whisper', arg: { story: 2 } },
    { id: 'sch_mirror_kim', tier: 2, cams: [3], kind: 'figure', arg: { prop: 'mirror' } },
    { id: 'sch_clock_fast', tier: 2, cams: [0], kind: 'spin', arg: { prop: 'clockHands', axis: 'z', speed: 0.8 } },
    { id: 'sch_desk_shift2', tier: 2, cams: [0], kind: 'move', arg: { prop: 'deskRowC', pos: [-0.55, 0, 0.32] } },
    { id: 'sch_notice_chalk', tier: 2, cams: [1], kind: 'swap', arg: { mat: 'noticePhoto', tex: 'chalk' } },
    { id: 'sch_cone_gym', tier: 2, cams: [2], kind: 'clone', arg: { prop: 'cone_gym' } },
    { id: 'sch_hoop_swing2', tier: 2, cams: [2], kind: 'spin', arg: { prop: 'hoop', axis: 'z', speed: 1.3, amp: 0.24 } },
    { id: 'sch_bleachers', tier: 2, cams: [2], kind: 'move', arg: { prop: 'bleachers', pos: [0.45, 0, 0] } },
    { id: 'sch_sink_move', tier: 2, cams: [3], kind: 'move', arg: { prop: 'sinkA', pos: [0, 0, 0.4] } },
    { id: 'sch_hand_mirror', tier: 2, cams: [3], kind: 'hand', arg: { prop: 'hand_mirror' } },
    { id: 'sch_stall', tier: 3, cams: [3], kind: 'move', arg: { prop: 'stallDoor', rotY: 1.5 } },
    { id: 'sch_kim_stage', tier: 3, cams: [2], kind: 'figure', arg: { prop: 'fig_kim_stage' } },
    { id: 'sch_kim_gym', tier: 3, cams: [2], kind: 'figure', arg: { prop: 'fig_kim_gym' } },
    { id: 'sch_window_shadow', tier: 3, cams: [0], kind: 'figure', arg: { prop: 'fig_window_shadow' } },
    { id: 'sch_extra_desk', tier: 3, cams: [0], kind: 'clone', arg: { prop: 'extraDesk' } },
    { id: 'sch_fig_window2', tier: 3, cams: [0], kind: 'figure', arg: { prop: 'fig_window_shadow2' } },
    { id: 'sch_stall2', tier: 3, cams: [3], kind: 'move', arg: { prop: 'stallDoor2', rotY: -1.25 } },
    { id: 'sch_globe_move', tier: 1, cams: [0], kind: 'move', arg: { prop: 'globe', pos: [-0.45, 0, 0.2] } },
    { id: 'sch_globe_gone', tier: 1, cams: [0], kind: 'toggle', arg: { prop: 'globe', on: false } },
    { id: 'sch_backpack_move', tier: 1, cams: [0], kind: 'move', arg: { prop: 'backpack', pos: [0.45, 0, 0.3] } },
    { id: 'sch_fountain_gone', tier: 1, cams: [1], kind: 'toggle', arg: { prop: 'fountain', on: false } },
    { id: 'sch_bin_move', tier: 1, cams: [1], kind: 'move', arg: { prop: 'bin_corr', pos: [0.5, 0, 0.4] } },
    { id: 'sch_bottles_gone', tier: 1, cams: [2], kind: 'toggle', arg: { prop: 'bottles', on: false } },
    { id: 'sch_bucket_turn', tier: 1, cams: [3], kind: 'move', arg: { prop: 'bucket_w', rotY: 0.8 } },
    { id: 'sch_plate_slide', tier: 1, cams: [3], kind: 'move', arg: { prop: 'plate_w', pos: [0, 0.14, 0] } },
    { id: 'sch_globe_spin', tier: 2, cams: [0], kind: 'spin', arg: { prop: 'globe', axis: 'y', speed: 1.6 } },
    { id: 'sch_posterS_slide', tier: 2, cams: [0], kind: 'move', arg: { prop: 'poster_s', pos: [0, -0.25, 0] } },
    { id: 'sch_backpack_gone', tier: 2, cams: [0], kind: 'toggle', arg: { prop: 'backpack', on: false } },
    { id: 'sch_fountain_move', tier: 2, cams: [1], kind: 'move', arg: { prop: 'fountain', pos: [0.5, 0, 0.5] } },
    { id: 'sch_posterSc_gone', tier: 2, cams: [1], kind: 'toggle', arg: { prop: 'posterS_corr', on: false } },
    { id: 'sch_score_swap', tier: 2, cams: [2], kind: 'swap', arg: { mat: 'scoreboard', tex: 'static' } },
    { id: 'sch_bench_move', tier: 2, cams: [2], kind: 'move', arg: { prop: 'bench_gym', pos: [0.5, 0, 0.45] } },
    { id: 'sch_soap_gone', tier: 2, cams: [3], kind: 'toggle', arg: { prop: 'soap', on: false } }
  ]
};

function obsClamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function obsRng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function obsFmtTime(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
function obsMapById(id) { return OBS_MAPS.find(m => m.id === id) || null; }
function obsAnomDef(mapId, id) { const list = OBS_ANOM[mapId] || []; return list.find(a => a.id === id) || null; }

// deterministic schedule; returns [{t, id, tier, cam, patience}]
function planAnomalies(mapId, seed) {
  const map = obsMapById(mapId); if (!map) return [];
  const cat = OBS_ANOM[mapId]; const n = map.count;
  const r = obsRng((seed >>> 0) ^ 0xA11CE);
  const byId = Object.fromEntries(cat.map(a => [a.id, a]));
  const used = new Set(OBS_REQUIRED[mapId]); const out = [];
  const fixes = {};
  OBS_REQUIRED[mapId].forEach((id, k) => { fixes[Math.round((n - 1) * [0.08, 0.34, 0.56, 0.82][k])] = id; });
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1);
    const t = Math.round((9000 + (OBS_DURATION - 9000 - OBS_QUIET_TAIL) * Math.pow(p, 1.12)) / 50) * 50;
    let a = fixes[i] ? byId[fixes[i]] : null;
    if (a) used.add(a.id);
    if (!a) {
      const w = p < 0.34 ? [0.82, 0.18, 0] : p < 0.67 ? [0.30, 0.52, 0.18] : [0.02, 0.38, 0.60];
      const roll = r(); const tier = roll < w[0] ? 1 : roll < w[0] + w[1] ? 2 : 3;
      let cands = cat.filter(c => c.tier === tier && !used.has(c.id));
      if (!cands.length) cands = cat.filter(c => !used.has(c.id));
      if (!cands.length) cands = cat;
      a = cands[Math.floor(r() * cands.length)]; used.add(a.id);
    }
    const mul = map.patienceMul * (1.15 - 0.35 * p);
    const base = a.patience || OBS_TIER_BASE[a.tier];
    const patience = Math.max(OBS_MIN_PATIENCE, Math.round(base * mul / 100) * 100);
    out.push({ t, id: a.id, tier: a.tier, cam: a.cams[Math.floor(r() * a.cams.length)], patience });
  }
  return out;
}

function obsFmtClock(elapsedMs) {
  var t = OBS_CLOCK.startSec + Math.floor((elapsedMs || 0) / 1000 * OBS_CLOCK.rate);
  t = ((t % 86400) + 86400) % 86400;
  return String(Math.floor(t / 3600)).padStart(2, '0') + ':' + String(Math.floor(t % 3600 / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
function obsAnomCat(def) {
  switch (def.kind) {
    case 'move': case 'spin': case 'grow': case 'sit': return 'move';
    case 'toggle': return def.arg && def.arg.on ? 'new' : 'gone';
    case 'clone': case 'figure': case 'hand': case 'sound': return 'new';
    case 'swap': case 'lamp': return 'change';
    case 'ramen': case 'tilt': return 'cam';
    case 'whisper': return 'sound';
    default: return 'change';
  }
}

const OBS = { OBS_DURATION, OBS_CAUGHT, OBS_VIDEO, OBS_MAPS, OBS_TIER_BASE, OBS_MIN_PATIENCE, OBS_CLOCK, OBS_REPORT, OBS_CATS,
  OBS_QUIET_TAIL, OBS_REQUIRED, OBS_KINDS, OBS_STORIES, OBS_MESSAGES, OBS_BTN, OBS_ANOM,
  obsClamp, obsRng, obsFmtTime, obsFmtClock, obsAnomCat, obsMapById, obsAnomDef, planAnomalies };
if (typeof module !== 'undefined' && module.exports) module.exports = OBS;



if (typeof document !== 'undefined') (function () {
'use strict';
/* ===================== runtime part A: assets, helpers, 3D worlds ===================== */
var CW = 960, CH = 540, VW = OBS_VIDEO.rw, VH = OBS_VIDEO.rh;
var cv = document.getElementById('oc');
var g = cv.getContext('2d');
var QS = new URLSearchParams(location.search);
var EMBED = QS.has('embed'), QA = QS.has('qa');
var DPR = 1;
var IMG = {}, TEX = {}, MODELS = {}, WORLDS = {};
var THREE_OK = (typeof THREE !== 'undefined');
var GLTFLoaderCtor = (THREE_OK && THREE.GLTFLoader) ? THREE.GLTFLoader : null;
window.__errs = [];

function loadImg(key, src) {
  return new Promise(function (res) {
    var im = new Image();
    im.onload = function () { IMG[key] = im; res(true); };
    im.onerror = function () { console.warn('img fail', src); window.__errs.push('img:' + src); res(false); };
    im.src = src;
  });
}
function loadModel(id) {
  return new Promise(function (res) {
    if (!GLTFLoaderCtor) { res(false); return; }
    try {
      new GLTFLoaderCtor().load('assets/models/' + id + '/' + id + '.gltf', function (gl) { MODELS[id] = gl.scene; res(true); }, undefined, function (e) { window.__errs.push('model:' + id); res(false); });
    } catch (e) { window.__errs.push('model-ex:' + id); res(false); }
  });
}

var GENFILES = {
  signN: 'sign_nuclear.png', signH: 'sign_hospital.png', signS: 'sign_school.png',
  posterN: 'poster_nuclear.png', posterH: 'poster_hospital.png', posterS: 'poster_school.png', posterK: 'poster_kim.png',
  clock_face: 'clock_face.png', blackboard: 'blackboard.png', blackboard_chalk: 'blackboard_chalk.png', notice_kim: 'notice_kim.png',
  static: 'static.png', flatline: 'flatline.png', dark_liquid: 'dark_liquid.png', hazard: 'hazard.png',
  panel_gauges: 'panel_gauges.png', monitor_ui: 'monitor_ui.png', handprint: 'handprint.png',
  kim_photo: 'kim_photo.png', kim_fig: 'kim_fig.png', kim_sil: 'kim_sil.png', kim_face_dark: 'kim_face_dark.png'
};
var TEXFILES = { concrete: 'concrete.jpg', metal_plates: 'metal_plates.jpg', tiles_hospital: 'tiles_hospital.jpg', linoleum: 'linoleum.jpg', plaster: 'plaster.jpg', wood_floor: 'wood_floor.jpg', metal_rust: 'metal_rust.jpg', dark_floor: 'dark_floor.jpg' };
var MODEL_IDS = ['SchoolChair_01', 'SchoolDesk_01', 'wheelchair_01', 'metal_stool_01', 'ArmChair_01', 'plastic_monobloc_chair_01', 'metal_office_desk', 'modular_industrial_pipes_01', 'wall_clock', 'WetFloorSign_01', 'hanging_industrial_lamp'];
var RAMENFILES = { r_bg: '../ramen/assets/bg.webp', r_hand: '../ramen/assets/icons/ph_hand.webp', r_liver: '../ramen/assets/icons/ph_liver.webp', r_brain: '../ramen/assets/icons/ph_brain.webp', r_heart: '../ramen/assets/icons/ph_heart.webp' };
var RAMEN_KEYS = Object.keys(RAMENFILES);

function preloadAll(onProgress) {
  var jobs = [];
  Object.keys(TEXFILES).forEach(function (k) { jobs.push(['tex/' + TEXFILES[k], 't_' + k]); });
  Object.keys(GENFILES).forEach(function (k) { jobs.push(['assets/gen/' + GENFILES[k], 'g_' + k]); });
  RAMEN_KEYS.forEach(function (k) { jobs.push([RAMENFILES[k], k]); });
  // GENFILES paths are stored already prefixed below
  var total = jobs.length + 36 + MODEL_IDS.length, done = 0;
  function tick() { done++; if (onProgress) onProgress(done / total); }
  var ps = jobs.map(function (j) {
    var src = j[0];
    if (src.indexOf('assets/gen/') === 0) src = src.replace('assets/gen/', 'assets/gen/');
    if (src.indexOf('assets/tex/') === 0) src = src.replace('assets/tex/', 'assets/tex/');
    if (src.indexOf('../ramen/') !== 0 && src.indexOf('assets/') !== 0) src = 'assets/' + src;
    return loadImg(j[1], src).then(function (r) { tick(); return r; });
  });
  for (var i = 0; i < 36; i++) (function (i) { ps.push(loadImg('h' + i, 'assets/hand/h_' + (i < 10 ? '0' : '') + i + '.webp').then(function (r) { tick(); return r; })); })(i);
  MODEL_IDS.forEach(function (id) { ps.push(loadModel(id).then(function (r) { tick(); return r; })); });
  return Promise.all(ps).then(function () { buildTEX(); });
}
function buildTEX() {
  if (!THREE_OK) return;
  Object.keys(IMG).forEach(function (k) {
    var im = IMG[k]; var key = k;
    if (key.indexOf('t_') === 0) {
      var t = new THREE.Texture(im); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; TEX[key.slice(2)] = t;
    } else if (key.indexOf('g_') === 0) {
      var t2 = new THREE.Texture(im); t2.encoding = THREE.sRGBEncoding; t2.needsUpdate = true; TEX[key.slice(2)] = t2; TEX[key] = t2;
      // short gen aliases
    }
  });
  // aliases used in catalogs / code
  if (TEX.g_static) TEX.static = TEX.g_static; if (TEX.g_dark_liquid) TEX.dark_liquid = TEX.g_dark_liquid;
  if (TEX.g_flatline) TEX.flatline = TEX.g_flatline; if (TEX.g_blackboard) TEX.blackboard = TEX.g_blackboard;
  if (TEX.g_blackboard_chalk) TEX.blackboard_chalk = TEX.g_blackboard_chalk;
  TEX.kim = TEX.g_kim_photo;
}
function texClone(key, rx, ry) {
  var t = TEX[key]; if (!t) return null;
  var c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); return c;
}
function TM(key, o) {
  o = o || {};
  var params = { color: o.color !== undefined ? o.color : 0xffffff };
  if (key && TEX[key]) params.map = TEX[key];
  if (o.emissive !== undefined) { params.emissive = o.emissive; params.emissiveIntensity = o.ei !== undefined ? o.ei : 1; }
  if (o.transparent) { params.transparent = true; params.opacity = o.opacity !== undefined ? o.opacity : 0.5; params.depthWrite = false; }
  if (o.double) params.side = THREE.DoubleSide;
  return new THREE.MeshLambertMaterial(params);
}
function TMrep(key, rx, ry, o) {
  o = o || {};
  var params = { color: o.color !== undefined ? o.color : 0xffffff };
  params.map = texClone(key, rx, ry);
  if (o.emissive !== undefined) { params.emissive = o.emissive; params.emissiveIntensity = o.ei !== undefined ? o.ei : 1; }
  return new THREE.MeshLambertMaterial(params);
}
function B(parent, w, h, d, mat, x, y, z, ry) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; parent.add(m); return m; }
function P(parent, w, h, mat, x, y, z, rx, ry, rz) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); parent.add(m); return m; }
function C(parent, rt, rb, h, seg, mat, x, y, z) { var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat); m.position.set(x, y, z); parent.add(m); return m; }
function S(parent, r, mat, x, y, z) { var m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat); m.position.set(x, y, z); parent.add(m); return m; }
function G(parent, x, y, z) { var grp = new THREE.Group(); grp.position.set(x || 0, y || 0, z || 0); parent.add(grp); return grp; }
function REG(w, name, obj) { w.props[name] = obj; return obj; }
var MODEL_LIFT = {};
function modelLift(id) {
  if (MODEL_LIFT[id] !== undefined) return MODEL_LIFT[id];
  var l = 0;
  if (MODELS[id]) { var b = new THREE.Box3().setFromObject(MODELS[id]); if (b.min.y < -0.02) l = -b.min.y; }
  MODEL_LIFT[id] = l; return l;
}
function useModel(id, parent, x, y, z, ry, s, noLift) {
  var grp = new THREE.Group(); grp.position.set(x || 0, y || 0, z || 0); grp.rotation.y = ry || 0; var sc = s || 1; grp.scale.setScalar(sc);
  var m = MODELS[id];
  if (m) {
    var c = m.clone(true);
    if (!noLift) { var lft = modelLift(id); if (lft) c.position.y += lft; }
    c.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var conv = function (mm) {
        if (!mm || mm.isMeshLambertMaterial) return mm;
        var p = { color: mm.color ? mm.color.clone() : new THREE.Color(0xffffff), side: mm.side, transparent: !!mm.transparent, opacity: mm.opacity === undefined ? 1 : mm.opacity };
        if (mm.map) p.map = mm.map;
        if (mm.emissive) { p.emissive = mm.emissive.clone(); p.emissiveIntensity = mm.emissiveIntensity === undefined ? 1 : mm.emissiveIntensity; }
        var nm = new THREE.MeshLambertMaterial(p);
        if (mm.map) nm.map = mm.map;
        return nm;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    grp.add(c);
  } else { B(grp, 0.45, 0.5, 0.45, TM('metal_plates', { rough: 0.6 }), 0, 0.25, 0); }
  parent.add(grp); return grp;
}
function addFig(w, parent, name, texKey, ww, hh, x, y, z, ry, opacity, flip) {
  var mat = new THREE.MeshBasicMaterial({ map: TEX[texKey], transparent: true, opacity: opacity === undefined ? 0.94 : opacity, depthWrite: false, side: THREE.DoubleSide });
  var m = P(parent, ww, hh, mat, x, y, z, 0, ry || 0, 0); if (flip) m.scale.x = -1; m.visible = false; REG(w, name, m); return m;
}
function addHand(w, parent, name, x, y, z, ry, rx, sc) {
  var mat = new THREE.MeshBasicMaterial({ map: TEX.g_handprint, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide });
  var m = P(parent, 0.58 * (sc || 1), 0.58 * (sc || 1), mat, x, y, z, rx || 0, ry || 0, 0); m.visible = false; REG(w, name, m); return m;
}
function swappable(w, name, mat, baseMap) {
  mat.userData.baseMap = baseMap || null; mat.userData.baseColor = mat.color.getHex(); w.mats[name] = mat; return mat;
}

/* ---------------- world scaffolding ---------------- */
function newWorld(id) {
  var w = { id: id, scene: new THREE.Scene(), props: {}, mats: {}, cams: [], lights: [], lightsBase: [], lightsFlicker: false, rooms: [] };
  w.scene.background = new THREE.Color(0x04060a);
  w.scene.fog = new THREE.FogExp2(0x05070b, 0.028);
  w.scene.add(new THREE.AmbientLight(0x707a90, 0.95));
  return w;
}
function addCam(w, idx, y, lookY, z) {
  var c = new THREE.PerspectiveCamera(52, VW / VH, 0.08, 90);
  c.position.set(idx * 60, y || 1.78, z === undefined ? 2.85 : z);
  c.lookAt(idx * 60, lookY === undefined ? 1.25 : lookY, -3.6);
  c.userData.baseQ = c.quaternion.clone();
  w.cams.push(c); return c;
}
function light(w, x, y, z, color, intensity, dist, idx) {
  var l = new THREE.PointLight(color === undefined ? 0xffe2c4 : color, (intensity === undefined ? 0.9 : intensity) * 1.4, dist || 12, 1.7);
  l.position.set((idx || 0) * 60 + x, y, z); l.userData.room = idx || 0; w.scene.add(l); w.lights.push(l); return l;
}
function room(w, idx, o) {
  o = o || {};
  var D = o.D || 6.4, W = o.W || 9, H = o.H || 3.2, zf = 2.6, zb = zf - D, zc = (zf + zb) / 2;
  var grp = new THREE.Group(); grp.position.x = idx * 60; w.scene.add(grp);
  var floorMat = TMrep(o.floor, W / 2.4, D / 2.4, { rough: 0.88 });
  var wallMat = TMrep(o.wall, 3, 1.5, { rough: 0.95, color: o.wallTint === undefined ? 0xffffff : o.wallTint });
  var ceilMat = new THREE.MeshStandardMaterial({ color: o.ceil === undefined ? 0x1b1e24 : o.ceil, roughness: 1 });
  P(grp, W, D, floorMat, 0, 0, zc, -Math.PI / 2, 0, 0);
  P(grp, W, H, wallMat, 0, H / 2, zb, 0, 0, 0);
  P(grp, D, H, wallMat, -W / 2, H / 2, zc, 0, Math.PI / 2, 0);
  P(grp, D, H, wallMat, W / 2, H / 2, zc, 0, -Math.PI / 2, 0);
  P(grp, W, D, ceilMat, 0, H, zc, Math.PI / 2, 0, 0);
  (o.lights || []).forEach(function (l) {
    light(w, l[0], l[1], l[2], l[3], l[4], l[5], idx);
    B(grp, 0.95, 0.06, 0.16, new THREE.MeshStandardMaterial({ color: 0x20242c, emissive: l[3] === undefined ? 0xfff0da : l[3], emissiveIntensity: 0.9, roughness: 0.5 }), l[0], H - 0.07, l[2]);
  });
  w.rooms.push({ idx: idx, zb: zb, zf: zf, W: W, D: D, grp: grp });
  return { grp: grp, zb: zb, zf: zf, W: W, D: D, H: H, zc: zc };
}
function sign(w, rm, key, idx) {
  return P(rm.grp, 1.95, 0.975, TM(key, { rough: 0.6, emissive: 0x222222, ei: 0.35 }), 0, 2.62, rm.zb + 0.03, 0, 0, 0);
}
function clockOnWall(w, rm, x, y, z, name) {
  P(rm.grp, 0.46, 0.46, TM('g_clock_face', { rough: 0.7 }), x, y, z, 0, 0, 0);
  var grp = G(rm.grp, x, y, z + 0.02); grp.rotation.z = 0.4;
  B(grp, 0.022, 0.15, 0.01, TM(null, { color: 0x1b1b1b }), 0, 0.055, 0);
  var h2 = B(grp, 0.034, 0.11, 0.01, TM(null, { color: 0x1b1b1b }), 0, 0.04, 0.004); h2.rotation.z = 1.1;
  if (name) REG(w, name, grp);
  return grp;
}
function extBox(w, rm, x, z) {
  var c = C(rm.grp, 0.085, 0.085, 0.46, 12, TM(null, { color: 0xb01f1f, rough: 0.45, metal: 0.3 }), x, 0.3, z);
  C(rm.grp, 0.03, 0.03, 0.1, 8, TM(null, { color: 0x222222 }), x, 0.58, z);
  B(rm.grp, 0.05, 0.16, 0.03, TM(null, { color: 0x111111 }), x, 0.45, z + 0.07);
  return c;
}
function wallPipe(rm, x1, x2, y, z, mat) {
  var m = C(rm.grp, 0.05, 0.05, Math.abs(x2 - x1), 10, mat || TM('metal_rust', { rough: 0.55, metal: 0.4 }), (x1 + x2) / 2, y, z);
  m.rotation.z = Math.PI / 2; return m;
}
function ceilingDuct(rm, y, z, len, mat) {
  var m = B(rm.grp, len, 0.16, 0.22, mat || TM('metal_plates', { rough: 0.5, metal: 0.35 }), 0, y, z); return m;
}

/* ===================== NUCLEAR ===================== */
function buildNuclear() {
  var w = newWorld('nuclear');
  addCam(w, 0); addCam(w, 1); addCam(w, 2); addCam(w, 3, 1.7, 1.3, 2.85);
  // ---------------- CAM 0: 제어실 ----------------
  var r0 = room(w, 0, { floor: 'linoleum', wall: 'plaster', wallTint: 0xa4a8ae, lights: [[-1.6, 3.05, -1.4, 0xffe0b2, 0.95, 14], [1.9, 3.05, -2.3, 0xffd6a0, 0.75, 14]] });
  sign(w, r0, 'g_signN', 0);
  // console desk (custom multi-part) + operator desk corner
  var cg = G(r0.grp, 0, 0, -2.2);
  B(cg, 4.6, 0.9, 1.0, TM('metal_plates', { rough: 0.5, metal: 0.25 }), 0, 0.45, 0);
  B(cg, 4.7, 0.07, 1.08, TM('dark_floor', { rough: 0.45, metal: 0.2 }), 0, 0.93, 0.02);
  for (var i = 0; i < 3; i++) B(cg, 0.9, 0.7, 0.05, TM('metal_rust', { rough: 0.6, metal: 0.3 }), -1.5 + i * 1.5, 0.45, 0.52);
  for (var k = 0; k < 10; k++) B(cg, 0.06, 0.045, 0.03, TM(null, { color: [0x55ff99, 0xff5544, 0xffcc44][k % 3], emissive: [0x33cc77, 0xaa2211, 0xcc9922][k % 3], ei: 1.2 }), -2.0 + k * 0.35, 0.9, 0.5);
  // gauge wall panel + needles
  var panel = P(r0.grp, 3.4, 1.7, TM('g_panel_gauges', { rough: 0.55 }), 0, 2.15, r0.zb + 0.03, 0, 0, 0);
  var needles = G(r0.grp, 0, 0, r0.zb + 0.09); REG(w, 'gaugeNeedles', needles);
  [-1.0, 0.0, 1.0].forEach(function (nx, ni) {
    var piv = G(needles, nx, 2.32 - ni * 0.18, 0); piv.rotation.z = ni * 0.7;
    B(piv, 0.03, 0.32, 0.012, TM(null, { color: 0xc42020, emissive: 0x661010, ei: 0.6 }), 0, 0.14, 0);
    C(piv, 0.035, 0.035, 0.02, 10, TM(null, { color: 0x222222 }), 0, 0, 0).rotation.x = Math.PI / 2;
  });
  // wall monitor (swap target)
  var smMat = new THREE.MeshStandardMaterial({ map: TEX.g_monitor_ui, rough: 0.35, emissive: 0x0a1a2a, emissiveIntensity: 0.8 });
  swappable(w, 'screen_wall', smMat, TEX.g_monitor_ui);
  B(r0.grp, 1.66, 1.04, 0.08, TM(null, { color: 0x15181d }), 2.95, 2.2, r0.zb + 0.05);
  P(r0.grp, 1.5, 0.86, smMat, 2.95, 2.2, r0.zb + 0.1, 0, 0, 0);
  // warning lamp (toggle/lamp)
  B(r0.grp, 0.2, 0.2, 0.12, TM(null, { color: 0x2a2622, rough: 0.6 }), 3.75, 3.0, r0.zb + 0.1);
  var lw = S(r0.grp, 0.075, new THREE.MeshStandardMaterial({ color: 0x551111, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.3 }), 3.75, 3.0, r0.zb + 0.19);
  lw.visible = false; REG(w, 'lamp_warn', lw);
  clockOnWall(w, r0, -3.55, 2.78, r0.zb + 0.035, 'clockHands');
  // operator chair (grow) + extra chair
  var chair = useModel('ArmChair_01', r0.grp, 0.5, 0, -0.55, 2.8, 1.0); REG(w, 'chair_ctrl', chair);
  useModel('ArmChair_01', r0.grp, 2.25, 0, -1.0, -0.3, 1.0);
  // glass partition with handprint
  B(r0.grp, 1.2, 2.1, 0.05, TM(null, { color: 0x2d3c44, transparent: true, opacity: 0.35, rough: 0.15 }), -3.4, 1.2, -1.7, 0.5);
  addHand(w, r0.grp, 'hand_ctrl', -3.32, 1.45, -1.66, 0.5 + Math.PI, 0, 1.05);
  addFig(w, r0.grp, 'fig_kim_ctrl', 'g_kim_fig', 0.72, 1.95, -3.5, 1.2, r0.zb + 0.3, 0.25, 0.9);
  var helm = G(r0.grp, 1.55, 0.97, -2.15); REG(w, 'helmet', helm); helm.visible = false;
  S(helm, 0.115, TM(null, { color: 0xe9a12a, rough: 0.4 }), 0, 0.07, 0).scale.y = 0.72;
  C(helm, 0.18, 0.2, 0.022, 16, TM(null, { color: 0xe9a12a, rough: 0.45 }), 0, 0.02, 0);
  B(helm, 0.05, 0.03, 0.2, TM(null, { color: 0xe9a12a, rough: 0.45 }), 0, 0.055, 0.02);
  var photoMat = swappable(w, 'photo_ctrl', new THREE.MeshLambertMaterial({ map: TEX.g_blackboard, color: 0x8a8f96 }), TEX.g_blackboard);
  B(r0.grp, 0.62, 0.8, 0.05, TM(null, { color: 0x2a2420, rough: 0.6 }), -2.45, 2.15, r0.zb + 0.03);
  P(r0.grp, 0.5, 0.64, photoMat, -2.45, 2.15, r0.zb + 0.065, 0, 0, 0);
  addFig(w, r0.grp, 'fig_kim_ctrl2', 'g_kim_fig', 0.6, 1.7, 1.95, 1.05, r0.zb + 0.3, -0.2, 0.85);
  var mug = G(r0.grp, 0.95, 1.0, -2.1); REG(w, 'mug_ctrl', mug);
  C(mug, 0.05, 0.045, 0.1, 12, TM(null, { color: 0xe8e2d2, rough: 0.35 }), 0, 0.02, 0);
  C(mug, 0.054, 0.054, 0.012, 12, TM(null, { color: 0x6a3b2a, rough: 0.5 }), 0, 0.0, 0);
  var fanC = G(r0.grp, -1.25, 1.27, -2.25); REG(w, 'fan_ctrl', fanC);
  var fc = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 20), TM(null, { color: 0x9aa2a8, metal: 0.5, rough: 0.4 })); fanC.add(fc);
  for (var fb = 0; fb < 4; fb++) { var fbl = B(fanC, 0.05, 0.14, 0.01, TM(null, { color: 0xbfc7cc, metal: 0.3 }), 0, 0, 0); fbl.rotation.z = fb * Math.PI / 2; fbl.translateY(0.07); }
  C(fanC, 0.015, 0.02, 0.16, 8, TM(null, { color: 0x6f777c, metal: 0.5 }), 0, -0.2, 0);
  B(r0.grp, 0.22, 0.03, 0.14, TM(null, { color: 0x4a5055, metal: 0.4 }), -1.25, 0.98, -2.25);
  var pn = P(r0.grp, 0.6, 0.83, TM('g_posterN', { rough: 0.8 }), 1.55, 2.18, r0.zb + 0.035, 0, 0, 0); REG(w, 'poster_n', pn);
  var binC = C(r0.grp, 0.16, 0.13, 0.34, 14, TM(null, { color: 0x3c444b, metal: 0.3, rough: 0.6 }), 2.95, 0.17, 0.6); REG(w, 'bin_ctrl', binC);
  var bkC = G(r0.grp, -1.5, 0.99, -2.05); REG(w, 'book_ctrl', bkC);
  B(bkC, 0.32, 0.045, 0.23, TM(null, { color: 0x26456e, rough: 0.65 }), 0, 0, 0, 0.2); B(bkC, 0.3, 0.02, 0.21, TM(null, { color: 0xe3ddc8, rough: 0.9 }), 0.01, 0.03, 0, 0.2);
  // extras: cabinets, pipes, vent, hazard strip, lamp
  B(r0.grp, 1.3, 2.0, 0.45, TM('metal_plates', { rough: 0.55, metal: 0.3 }), 3.6, 1.0, -1.2);
  B(r0.grp, 1.4, 0.06, 0.5, TM('dark_floor', { rough: 0.5 }), 3.6, 2.02, -1.2);
  useModel('hanging_industrial_lamp', r0.grp, -1.7, 3.12, -1.1, 0.4, 1.0, true);
  useModel('hanging_industrial_lamp', r0.grp, 1.6, 3.12, -1.7, -0.2, 1.0, true);
  wallPipe(r0, -4.4, 4.4, 3.05, r0.zb + 0.1);
  wallPipe(r0, -4.4, 4.4, 2.95, r0.zb + 0.16);
  P(r0.grp, 6.0, 0.28, TM('g_hazard', { rough: 0.8 }), 0, 0.014, 0.2, -Math.PI / 2, 0, 0);
  B(r0.grp, 0.8, 0.35, 0.25, TM(null, { color: 0x3a3f46 }), -3.1, 0.2, 1.6);
  B(r0.grp, 0.12, 0.36, 0.12, TM(null, { color: 0x7a1a1a, rough: 0.3 }), -3.1, 0.6, 1.6);
  B(r0.grp, 0.6, 0.08, 0.4, TM(null, { color: 0xdcdcd0 }), 2.9, 0.93, -2.2);
  // ---------------- CAM 1: 원자로 홀 ----------------
  var r1 = room(w, 1, { floor: 'concrete', wall: 'metal_rust', wallTint: 0x9aa0a4, H: 4.2, lights: [[-2.4, 3.7, -0.6, 0xffd9b0, 0.8, 16], [2.2, 3.7, -2.4, 0xffcf9a, 0.65, 16], [0, 2.3, -1.6, 0x36e8cc, 1.0, 13]] });
  sign(w, r1, 'g_signN', 1);
  var vesselMat = TM('metal_plates', { rough: 0.42, metal: 0.5, color: 0x9fa6a8 });
  C(r1.grp, 1.0, 1.05, 2.5, 26, vesselMat, 0, 1.25, -2.4);
  S(r1.grp, 1.0, vesselMat, 0, 2.5, -2.4).scale.y = 0.55;
  C(r1.grp, 1.08, 1.08, 0.12, 26, TM('metal_rust', { rough: 0.5, metal: 0.5 }), 0, 2.1, -2.4);
  C(r1.grp, 1.08, 1.08, 0.12, 26, TM('metal_rust', { rough: 0.5, metal: 0.5 }), 0, 0.7, -2.4);
  var coreMat = new THREE.MeshStandardMaterial({ color: 0x1e6b5c, emissive: 0x35ffd2, emissiveIntensity: 1.7, roughness: 0.35 });
  C(r1.grp, 1.02, 1.02, 0.16, 26, coreMat, 0, 1.45, -2.4);
  P(r1.grp, 3.6, 0.42, new THREE.MeshBasicMaterial({ color: 0x1c6a58 }), 0, 1.45, -1.34, 0.05, 0, 0).visible = false;
  // bolts around upper flange
  for (var bi = 0; bi < 14; bi++) { var a = bi / 14 * Math.PI * 2; C(r1.grp, 0.035, 0.035, 0.06, 6, TM(null, { color: 0x33383c, metal: 0.6, rough: 0.4 }), Math.cos(a) * 1.13, 2.1, -2.4 + Math.sin(a) * 1.13); }
  // control rods on top
  for (var ri = 0; ri < 5; ri++) C(r1.grp, 0.035, 0.035, 0.8 + ri * 0.06, 8, TM('metal_rust', { rough: 0.4, metal: 0.6 }), -0.4 + ri * 0.2, 3.35 + ri * 0.03, -2.4 - (ri % 2) * 0.18);
  // catwalk
  B(r1.grp, 7.2, 0.08, 1.0, TM('metal_plates', { rough: 0.5, metal: 0.4 }), 0, 2.85, -2.1);
  for (var pj = 0; pj < 7; pj++) { B(r1.grp, 0.04, 0.9, 0.04, TM(null, { color: 0x3c4247, metal: 0.5, rough: 0.4 }), -3.6 + pj * 1.2, 3.3, -1.62); }
  B(r1.grp, 7.2, 0.045, 0.045, TM(null, { color: 0x3c4247, metal: 0.5, rough: 0.4 }), 0, 3.74, -1.62);
  B(r1.grp, 7.2, 0.045, 0.045, TM(null, { color: 0x3c4247, metal: 0.5, rough: 0.4 }), 0, 3.32, -1.62);
  // pipes + stairs
  useModel('modular_industrial_pipes_01', r1.grp, -3.3, 0, -2.6, 0.35, 1.0);
  useModel('modular_industrial_pipes_01', r1.grp, 3.2, 0, -2.7, -0.5, 1.0);
  var valve = G(r1.grp, 1.9, 1.45, -1.35); REG(w, 'valve', valve);
  var vt = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 8, 20), TM(null, { color: 0xb03024, metal: 0.4, rough: 0.45 })); valve.add(vt);
  B(valve, 0.4, 0.035, 0.035, TM(null, { color: 0x9a2a20, metal: 0.4 }), 0, 0, 0.01);
  B(valve, 0.035, 0.4, 0.035, TM(null, { color: 0x9a2a20, metal: 0.4 }), 0, 0, 0.01);
  C(valve, 0.05, 0.05, 0.06, 10, TM(null, { color: 0x333a3e, metal: 0.5 }), 0, 0, -0.02);
  addHand(w, r1.grp, 'hand_reactor', 4.43, 1.7, -0.9, -Math.PI / 2, 0, 1.25);
  var bar = G(r1.grp, -2.85, 0, -1.7); REG(w, 'barrel_hall', bar);
  C(bar, 0.27, 0.27, 0.72, 16, TM(null, { color: 0xd8a21c, rough: 0.55 }), 0, 0.38, 0);
  C(bar, 0.275, 0.275, 0.16, 16, TM('g_hazard', { rough: 0.75 }), 0, 0.5, 0);
  C(bar, 0.28, 0.28, 0.03, 16, TM(null, { color: 0x2a2a2a, metal: 0.4 }), 0, 0.76, 0);
  var crt = G(r1.grp, 2.6, 0, -1.55); REG(w, 'crate_hall', crt);
  B(crt, 0.68, 0.66, 0.68, TM('plaster', { rough: 0.85, color: 0xb99a6a }), 0, 0.33, 0);
  B(crt, 0.72, 0.06, 0.72, TM('plaster', { rough: 0.85, color: 0x9c7c4e }), 0, 0.67, 0);
  B(crt, 0.1, 0.68, 0.7, TM(null, { color: 0x7a6038, rough: 0.8 }), 0, 0.34, 0); B(crt, 0.7, 0.68, 0.1, TM(null, { color: 0x7a6038, rough: 0.8 }), 0, 0.34, 0);
  var pkH = P(r1.grp, 0.5, 0.7, TM('g_posterK', { rough: 0.8 }), -3.7, 2.05, r1.zb + 0.04, 0, 0, 0); REG(w, 'posterK_hall', pkH);
  for (var si = 0; si < 5; si++) B(r1.grp, 1.2, 0.1, 0.32, TM('metal_plates', { rough: 0.55, metal: 0.3 }), -4.0, 0.25 + si * 0.42, -0.4 - si * 0.26);
  // hazard floor stripe + railing posts foreground
  P(r1.grp, 7.4, 0.34, TM('g_hazard', { rough: 0.85 }), 0, 0.014, 0.6, -Math.PI / 2, 0, 0);
  for (var fi = 0; fi < 6; fi++) B(r1.grp, 0.05, 0.85, 0.05, TM(null, { color: 0x9a7420, metal: 0.4, rough: 0.5 }), -3.75 + fi * 1.5, 0.42, 1.5);
  // steam
  var steamMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ea, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  var steam = G(r1.grp, 0, 0, 0); REG(w, 'steamA', steam);
  P(steam, 1.0, 1.7, steamMat, -2.6, 1.5, -2.0, 0, 0.3, 0); P(steam, 0.8, 1.4, steamMat, 2.6, 1.4, -2.1, 0, -0.4, 0); P(steam, 0.9, 1.5, steamMat, 2.9, 1.7, -2.0, 0, 0.1, 0); steam.visible = false;
  // leak + floor hole
  var leak = P(r1.grp, 1.8, 1.3, TM('g_dark_liquid', { rough: 0.15, metal: 0.1 }), 2.1, 0.02, -0.6, -Math.PI / 2, 0, 0); leak.visible = false; REG(w, 'leakPlane', leak);
  var fh = G(r1.grp, -1.5, 0, -0.2); B(fh, 2.0, 0.03, 1.5, new THREE.MeshBasicMaterial({ color: 0x010203 }), 0, 0.02, 0);
  P(fh, 2.25, 0.18, TM('g_hazard', { rough: 0.8 }), 0, 0.045, 0.84, -Math.PI / 2, 0, 0); P(fh, 2.25, 0.18, TM('g_hazard', { rough: 0.8 }), 0, 0.045, -0.84, -Math.PI / 2, 0, 0); fh.visible = false; REG(w, 'floorHole', fh);
  addFig(w, r1.grp, 'fig_kim_reactor', 'g_kim_fig', 0.62, 1.72, 1.45, 0.9, -3.25, -0.15, 0.85);
  B(r1.grp, 1.1, 1.6, 0.6, TM('metal_plates', { rough: 0.5, metal: 0.3 }), 3.9, 0.8, -0.4, -0.3);
  B(r1.grp, 0.9, 0.6, 0.1, TM('g_monitor_ui', { rough: 0.4, emissive: 0x0a1c22, ei: 0.6 }), 3.9, 1.45, -0.72, -0.3);
  ceilingDuct(r1, 4.0, -1.2, 9, TM('metal_rust', { rough: 0.5, metal: 0.4 }));
  // ---------------- CAM 2: 터빈 홀 ----------------
  var r2 = room(w, 2, { floor: 'dark_floor', wall: 'metal_plates', wallTint: 0x9aa0a6, H: 3.8, lights: [[-2.2, 3.3, -0.8, 0xffd6ac, 0.85, 15], [2.4, 3.3, -2.2, 0xffce98, 0.7, 15]] });
  sign(w, r2, 'g_signN', 2);
  [-1.85, 1.85].forEach(function (tx, ti) {
    var c1 = C(r2.grp, 0.62, 0.62, 3.0, 22, TM('metal_rust', { rough: 0.45, metal: 0.5, color: 0xa8a49c }), tx, 0.9, -2.5); c1.rotation.z = Math.PI / 2;
    C(r2.grp, 0.68, 0.68, 0.12, 22, TM('metal_plates', { rough: 0.4, metal: 0.55 }), tx - 1.1, 0.9, -2.5).rotation.z = Math.PI / 2;
    C(r2.grp, 0.68, 0.68, 0.12, 22, TM('metal_plates', { rough: 0.4, metal: 0.55 }), tx + 1.1, 0.9, -2.5).rotation.z = Math.PI / 2;
    for (var fi2 = 0; fi2 < 8; fi2++) { var ang = fi2 / 8 * Math.PI * 2; B(r2.grp, 0.22, 0.08, 0.16, TM(null, { color: 0x2c3034, metal: 0.5 }), tx - 1.24, 0.9 + Math.sin(ang) * 0.66, -2.5 + Math.cos(ang) * 0.66, 0); }
    B(r2.grp, 0.9, 0.35, 2.6, TM('metal_plates', { rough: 0.55, metal: 0.3 }), tx, 0.18, -2.5);
    C(r2.grp, 0.09, 0.09, 0.5, 10, TM(null, { color: 0x8a2a2a, metal: 0.4 }), tx - 0.9, 1.35, -2.0).rotation.x = 0.4;
  });
  useModel('modular_industrial_pipes_01', r2.grp, -3.4, 0, -2.0, 0.4, 1.05);
  useModel('modular_industrial_pipes_01', r2.grp, 3.3, 0, -2.2, -0.6, 1.05);
  // cone (toggle)
  var cone = G(r2.grp, 0.35, 0, -0.3); REG(w, 'cone', cone);
  C(cone, 0.035, 0.24, 0.62, 14, TM(null, { color: 0xe0621c, rough: 0.6 }), 0, 0.35, 0);
  B(cone, 0.52, 0.05, 0.52, TM(null, { color: 0xd8571a, rough: 0.6 }), 0, 0.03, 0);
  C(cone, 0.13, 0.16, 0.1, 14, TM(null, { color: 0xf0f0e8, rough: 0.5 }), 0, 0.34, 0);
  cone.visible = false;
  // floor grating + hazard
  P(r2.grp, 6.4, 0.36, TM('g_hazard', { rough: 0.85 }), 0, 0.014, 1.2, -Math.PI / 2, 0, 0);
  for (var gi = 0; gi < 5; gi++) B(r2.grp, 1.1, 0.02, 1.1, TM('metal_plates', { rough: 0.6, metal: 0.4 }), -3.6 + gi * 1.8, 0.03, 0.3);
  // cabinets, valve, lamp
  B(r2.grp, 1.5, 1.9, 0.55, TM('metal_plates', { rough: 0.5, metal: 0.3 }), -3.6, 0.95, -0.9, 0.4);
  for (var vi = 0; vi < 5; vi++) B(r2.grp, 0.07, 0.05, 0.03, TM(null, { color: 0x55ff88, emissive: 0x2faa55, ei: 1.1 }), -3.98 + vi * 0.18, 1.4, -0.66 + vi * 0.07);
  for (var gi2 = 0; gi2 < 2; gi2++) { var wheel = G(r2.grp, 3.4 + gi2 * 0.7, 1.3, -0.2); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 18), TM(null, { color: 0xa02a22, metal: 0.4, rough: 0.5 }))); wheel.rotation.y = 0.3; }
  useModel('hanging_industrial_lamp', r2.grp, -1.5, 3.72, -1.2, 0.5, 1.1, true);
  useModel('hanging_industrial_lamp', r2.grp, 1.8, 3.72, -1.8, -0.4, 1.1, true);
  var bkt = C(r2.grp, 0.17, 0.14, 0.32, 14, TM(null, { color: 0x5c6a72, metal: 0.3, rough: 0.6 }), -1.05, 0.16, -0.85); REG(w, 'bucket_t', bkt);
  var tbx = G(r2.grp, 1.45, 0, -1.65); REG(w, 'toolbox_t', tbx);
  B(tbx, 0.5, 0.26, 0.3, TM(null, { color: 0xb03024, metal: 0.2, rough: 0.5 }), 0, 0.13, 0);
  B(tbx, 0.52, 0.03, 0.32, TM(null, { color: 0x8a2219, rough: 0.5 }), 0, 0.27, 0);
  B(tbx, 0.26, 0.04, 0.04, TM(null, { color: 0x2a2e31, metal: 0.5 }), 0, 0.31, 0);
  C(r2.grp, 0.045, 0.06, 0.95, 10, TM(null, { color: 0x4a5156, metal: 0.4 }), -2.55, 0.47, -1.55);
  B(r2.grp, 0.5, 0.05, 0.4, TM(null, { color: 0x3a4045, metal: 0.4 }), -2.55, 0.03, -1.55);
  var fbig = G(r2.grp, -2.55, 1.22, -1.55); REG(w, 'fan_big', fbig);
  var fbc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 26), TM(null, { color: 0x9aa2a8, metal: 0.5, rough: 0.4 })); fbig.add(fbc);
  for (var fg = 0; fg < 4; fg++) B(fbig, 0.03, 0.78, 0.02, TM(null, { color: 0x7a8288, metal: 0.4 }), 0, 0, 0, 0).rotation.z = fg * Math.PI / 4 + 0.2;
  for (var fq = 0; fq < 3; fq++) { var fqb = B(fbig, 0.16, 0.42, 0.012, TM(null, { color: 0xc4ccd0, metal: 0.2 }), 0, 0, 0); fqb.rotation.z = fq * Math.PI * 2 / 3; fqb.translateY(0.18); }
  var cst = G(r2.grp, 2.15, 0, -2.0); REG(w, 'cone_stack', cst);
  for (var cs = 0; cs < 3; cs++) { var cc2 = C(cst, 0.03, 0.2, 0.52, 12, TM(null, { color: cs === 1 ? 0xd8571a : 0xe0621c, rough: 0.6 }), -0.28 + cs * 0.28, 0.27, (cs % 2) * 0.12); }
  B(cst, 1.0, 0.04, 0.34, TM(null, { color: 0x3a3f43, rough: 0.7 }), 0, 0.02, 0.06);
  P(r2.grp, 2.2, 1.1, TM('g_monitor_ui', { rough: 0.4, emissive: 0x0a1a26, ei: 0.7 }), 3.5, 2.5, r2.zb + 0.05, 0, 0, 0);
  // ---------------- CAM 3: 복도 ----------------
  var r3 = room(w, 3, { W: 4.4, D: 13, H: 2.9, floor: 'linoleum', wall: 'plaster', wallTint: 0xb0b3b8, lights: [[0, 2.7, -1.2, 0xffe2bc, 0.8, 12], [0, 2.7, -6.6, 0xffd9a8, 0.7, 12]] });
  sign(w, r3, 'g_signN', 3);
  wallPipe(r3, -2.1, 2.1, 2.72, r3.zb + 0.1);
  // door helper for corridor: hinge group
  function door(w, parent, name, x, z, side, open) {
    var grp = G(parent, x, 0, z);
    var panel = B(grp, 0.06, 2.05, 0.92, TM('metal_plates', { rough: 0.6, metal: 0.25, color: 0x8b8f92 }), 0, 1.02, side * 0.46);
    B(grp, 0.09, 0.05, 0.16, TM(null, { color: 0x222222 }), side * 0.05, 1.0, side * 0.8);
    P(grp, 0.36, 0.36, TM('g_hazard', { rough: 0.8 }), 0.035 * (side > 0 ? 1 : -1), 1.55, side * 0.46, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    if (name) REG(w, name, grp);
    return grp;
  }
  door(w, r3.grp, 'doorA', -2.12, -2.2, 1, true);
  door(w, r3.grp, null, -2.12, -5.2, 1, false).rotation.y = 0;
  door(w, r3.grp, null, -2.12, -8.2, 1, false);
  door(w, r3.grp, null, 2.12, -1.0, 1, false).rotation.y = Math.PI;
  door(w, r3.grp, 'doorB', 2.12, -6.0, 1, false).rotation.y = Math.PI;
  door(w, r3.grp, 'extraDoor', 2.12, -3.6, 1, false).rotation.y = Math.PI;
  w.props.extraDoor.visible = false;
  // end exit sign + fixture
  P(r3.grp, 0.8, 0.3, new THREE.MeshBasicMaterial({ color: 0x1a8a50 }), 0, 2.45, r3.zb + 0.06, 0, 0, 0);
  B(r3.grp, 4.4, 0.05, 0.5, TM('dark_floor', { rough: 0.7 }), 0, 0.02, r3.zc);
  P(r3.grp, 4.4, 0.3, TM('g_hazard', { rough: 0.85 }), 0, 0.016, 0.9, -Math.PI / 2, 0, 0);
  useModel('hanging_industrial_lamp', r3.grp, 0, 2.84, -0.9, 0, 0.9, true);
  useModel('hanging_industrial_lamp', r3.grp, 0, 2.84, -5.4, 0.3, 0.9, true);
  extBox(w, r3, -1.9, -0.2);
  var cc = useModel('ArmChair_01', r3.grp, 1.15, 0, -4.6, 1.3, 0.92); cc.visible = false; REG(w, 'chair_corr', cc);
  var bxC = G(r3.grp, -1.55, 0, -3.0); REG(w, 'box_corr', bxC);
  B(bxC, 0.56, 0.5, 0.56, TM('plaster', { rough: 0.9, color: 0xbfa27a }), 0, 0.25, 0);
  B(bxC, 0.42, 0.36, 0.42, TM('plaster', { rough: 0.9, color: 0xa88a60 }), 0.05, 0.69, 0.02, 0.25);
  B(bxC, 0.58, 0.05, 0.58, TM(null, { color: 0x8a7a5a, rough: 0.8 }), 0, 0.51, 0);
  var mopG = G(r3.grp, -1.45, 0, -6.9); REG(w, 'mop', mopG);
  C(mopG, 0.17, 0.14, 0.32, 14, TM(null, { color: 0xd8b21c, metal: 0.2, rough: 0.6 }), 0, 0.16, 0);
  C(mopG, 0.02, 0.02, 1.25, 8, TM(null, { color: 0xb99a6a, rough: 0.8 }), 0.05, 0.66, 0.08);
  B(mopG, 0.26, 0.06, 0.16, TM(null, { color: 0xdcd6c4, rough: 0.95 }), 0.05, 0.05, 0.08);
  var pcr = P(r3.grp, 0.6, 0.83, TM('g_posterK', { rough: 0.85 }), 2.14, 1.65, -4.7, 0, -Math.PI / 2, 0); REG(w, 'poster_corr', pcr);
  B(r3.grp, 0.5, 0.6, 0.4, TM('metal_plates', { rough: 0.55, metal: 0.3 }), 1.8, 0.3, -3.2);
  addFig(w, r3.grp, 'fig_kim_corridor', 'g_kim_fig', 0.6, 1.75, 0.1, 0.95, -11.4, 0, 0.65);
  w.note = 'nuclear';
  return finProps(w);
}

/* ===================== HOSPITAL ===================== */
function buildHospital() {
  var w = newWorld('hospital');
  addCam(w, 0); addCam(w, 1); addCam(w, 2); addCam(w, 3);
  // shared soft shadows planes helper
  // ---------------- CAM 0: 병실 ----------------
  var r0 = room(w, 0, { floor: 'tiles_hospital', wall: 'plaster', wallTint: 0xc6d2cf, lights: [[-1.8, 3.05, -1.2, 0xdfefff, 0.85, 13], [1.8, 3.05, -2.2, 0xd8ecff, 0.7, 13]] });
  sign(w, r0, 'g_signH', 0);
  function bed(parent, x, z, ry, sheetMat) {
    var bg = G(parent, x, 0, z); bg.rotation.y = ry || 0;
    B(bg, 1.05, 0.1, 2.15, TM('metal_plates', { rough: 0.5, metal: 0.35 }), 0, 0.36, 0);
    B(bg, 0.95, 0.16, 2.0, TM(null, { color: 0xcfd6d6, rough: 0.95 }), 0, 0.5, 0);
    B(bg, 0.72, 0.1, 0.36, TM(null, { color: 0xeceff0, rough: 0.95 }), 0, 0.63, -0.78);
    P(bg, 0.98, 1.45, sheetMat, 0, 0.585, 0.24, -Math.PI / 2, 0, 0);
    B(bg, 1.05, 1.0, 0.08, TM('metal_plates', { rough: 0.5, metal: 0.35 }), 0, 0.62, -1.1);
    B(bg, 1.05, 0.7, 0.06, TM('metal_plates', { rough: 0.5, metal: 0.35 }), 0, 0.5, 1.1);
    [[-0.46, -0.95], [0.46, -0.95], [-0.46, 0.95], [0.46, 0.95]].forEach(function (p) { B(bg, 0.05, 0.32, 0.05, TM(null, { color: 0x8a9094, metal: 0.5 }), p[0], 0.16, p[1]); });
    return bg;
  }
  var sheetMat0 = TM(null, { color: 0xdde6e2, rough: 0.95 });
  var bedA = bed(r0.grp, -2.0, -2.3, 0, TM(null, { color: 0xdde6e2, rough: 0.95 })); REG(w, 'bedA', bedA);
  var bedB = bed(r0.grp, 1.6, -2.5, 0, TM(null, { color: 0xd6e2e4, rough: 0.95 }));
  // bodyB: sits up under sheet on bedB
  var body = G(bedB, 0, 0.67, -0.35); REG(w, 'bodyB', body); body.visible = false;
  B(body, 0.42, 0.34, 0.9, TM(null, { color: 0x9aa7a2, rough: 0.9 }), 0, -0.08, 0.25);
  S(body, 0.13, TM(null, { color: 0x8d9a98, rough: 0.8 }), 0, 0.12, -0.28);
  B(body, 0.5, 0.08, 1.0, TM(null, { color: 0xdfe7e4, rough: 0.95 }), 0, -0.16, 0.15);
  // curtain (toggle): pleated panels hanging from a rail
  B(r0.grp, 4.4, 0.05, 0.05, TM(null, { color: 0x8f989c, metal: 0.4 }), -0.4, 2.46, -1.15);
  var curtG = G(r0.grp, -1.62, 0, -1.15); REG(w, 'curtain', curtG);
  var curtMat = TM('plaster', { rough: 0.95, color: 0x9fc2c8, double: true });
  for (var cp = 0; cp < 7; cp++) P(curtG, 0.36, 1.95, curtMat, -0.98 + cp * 0.32, 1.47, (cp % 2 ? 0.035 : -0.035), 0, 0, cp % 2 ? 0.02 : -0.02);
  // IV pole with swappable bag
  var ivMat = swappable(w, 'ivBag', new THREE.MeshStandardMaterial({ map: null, color: 0xd7e8e8, transparent: true, opacity: 0.85, roughness: 0.25 }), null);
  C(r0.grp, 0.025, 0.025, 1.9, 8, TM(null, { color: 0x9aa2a6, metal: 0.6, rough: 0.35 }), -0.55, 0.95, -1.9);
  B(r0.grp, 0.36, 0.03, 0.03, TM(null, { color: 0x9aa2a6, metal: 0.6 }), -0.55, 1.88, -1.9);
  P(r0.grp, 0.010, 0.5, TM(null, { color: 0x223333, transparent: true, opacity: 0.7 }), -0.42, 1.45, -1.9, 0, 0, 0.02);
  P(r0.grp, 0.17, 0.28, ivMat, -0.42, 1.68, -1.9, 0, 0, 0);
  // window + face
  B(r0.grp, 0.1, 1.5, 1.7, TM(null, { color: 0x23282e }), 2.9, 1.9, r0.zb + 0.02);
  P(r0.grp, 1.5, 1.35, new THREE.MeshStandardMaterial({ color: 0x162235, emissive: 0x1a3052, emissiveIntensity: 0.8, roughness: 0.2 }), 2.9, 1.9, r0.zb + 0.06, 0, 0, 0);
  addFig(w, r0.grp, 'fig_window_face', 'g_kim_face_dark', 0.75, 0.75, 2.9, 1.95, r0.zb + 0.095, 0, 0.8);
  // chair_wait (grow) + second chair
  var cw = useModel('plastic_monobloc_chair_01', r0.grp, 2.35, 0, -0.45, -0.5, 1.0); REG(w, 'chair_wait', cw);
  useModel('plastic_monobloc_chair_01', r0.grp, 3.1, 0, 0.55, -0.2, 1.0);
  var mc = G(r0.grp, -2.85, 0, -1.15); REG(w, 'medCart', mc); mc.visible = false;
  B(mc, 0.52, 0.74, 0.44, TM('metal_plates', { rough: 0.45, metal: 0.4 }), 0, 0.5, 0);
  for (var mci = 0; mci < 3; mci++) { B(mc, 0.44, 0.16, 0.03, TM(null, { color: 0xb9c2c6, metal: 0.3, rough: 0.5 }), 0, 0.3 + mci * 0.2, 0.23); B(mc, 0.14, 0.025, 0.03, TM(null, { color: 0x40484c, metal: 0.5 }), 0, 0.34 + mci * 0.2, 0.25); }
  C(mc, 0.03, 0.03, 0.14, 6, TM(null, { color: 0x33393d, metal: 0.5 }), -0.2, 0.07, 0.16); C(mc, 0.03, 0.03, 0.14, 6, TM(null, { color: 0x33393d, metal: 0.5 }), 0.2, 0.07, 0.16);
  addHand(w, r0.grp, 'hand_ward', -1.95, 0.72, -1.75, 0, -1.0, 0.85);
  // nightstand, monitor, clock, wall rail
  B(r0.grp, 0.45, 0.55, 0.4, TM('plaster', { rough: 0.7, color: 0xc9c3b2 }), -3.15, 0.28, -2.9);
  B(r0.grp, 0.5, 0.04, 0.45, TM(null, { color: 0x9c8a66 }), -3.15, 0.56, -2.9);
  B(r0.grp, 0.42, 0.3, 0.08, TM(null, { color: 0x0c1114 }), 0.35, 1.55, r0.zb + 0.07);
  P(r0.grp, 0.36, 0.24, TM('g_monitor_ui', { rough: 0.35, emissive: 0x0a2330, ei: 0.9 }), 0.35, 1.55, r0.zb + 0.115, 0, 0, 0);
  clockOnWall(w, r0, -0.5, 2.72, r0.zb + 0.035, 'clockWard');
  wallPipe(r0, -4.4, 4.4, 0.95, r0.zb + 0.07, TM(null, { color: 0xb7c2c0, rough: 0.5, metal: 0.2 }));
  B(r0.grp, 0.9, 2.0, 0.06, TM('plaster', { rough: 0.8, color: 0x9fb8b6 }), 4.1, 1.0, -1.2, -Math.PI / 2);
  B(r0.grp, 0.44, 0.55, 0.4, TM('plaster', { rough: 0.7, color: 0xc9c3b2 }), 0.3, 0.28, -2.95);
  B(r0.grp, 0.48, 0.04, 0.44, TM(null, { color: 0x9c8a66 }), 0.3, 0.56, -2.95);
  var flw = G(r0.grp, 0.3, 0.58, -2.95); REG(w, 'flower', flw);
  C(flw, 0.055, 0.045, 0.16, 12, TM(null, { color: 0xc9d6d8, rough: 0.25 }), 0, 0.08, 0);
  C(flw, 0.01, 0.01, 0.24, 6, TM(null, { color: 0x3f7a45, rough: 0.8 }), 0, 0.26, 0);
  S(flw, 0.05, TM(null, { color: 0xd85a6a, rough: 0.7 }), 0.07, 0.38, 0.02); S(flw, 0.045, TM(null, { color: 0xe6c85a, rough: 0.7 }), -0.06, 0.36, -0.02); S(flw, 0.04, TM(null, { color: 0xd85a6a, rough: 0.7 }), 0.0, 0.42, -0.03);
  var ph = P(r0.grp, 0.6, 0.83, TM('g_posterH', { rough: 0.8 }), -1.35, 2.25, r0.zb + 0.035, 0, 0, 0); REG(w, 'poster_h', ph);
  var mt = G(r0.grp, 1.6, 0.64, -1.62); REG(w, 'mealTray', mt);
  B(mt, 0.46, 0.03, 0.32, TM(null, { color: 0x7f8d94, metal: 0.45, rough: 0.35 }), 0, 0, 0);
  C(mt, 0.11, 0.1, 0.025, 14, TM(null, { color: 0xe8ecea, rough: 0.3 }), -0.08, 0.025, 0); C(mt, 0.045, 0.04, 0.09, 12, TM(null, { color: 0xd8813a, rough: 0.4 }), 0.14, 0.06, 0.06);
  // ---------------- CAM 1: 복도 ----------------
  var r1 = room(w, 1, { W: 4.8, D: 13, H: 3.0, floor: 'tiles_hospital', wall: 'plaster', wallTint: 0xbfcfcc, lights: [[0, 2.8, -1.4, 0xe6f2ff, 0.85, 12], [0, 2.8, -6.8, 0xdfeeff, 0.7, 12]] });
  sign(w, r1, 'g_signH', 1);
  // corridor doors
  for (var di = 0; di < 4; di++) { B(r1.grp, 0.07, 2.05, 0.95, TM('plaster', { rough: 0.7, color: 0x9bb0b0 }), -2.34, 1.02, -2.0 - di * 2.4); B(r1.grp, 0.05, 0.25, 0.5, new THREE.MeshBasicMaterial({ color: 0x27343a }), -2.29, 1.95, -2.0 - di * 2.4); }
  for (var di2 = 0; di2 < 3; di2++) { if (di2 === 1) continue; B(r1.grp, 0.07, 2.05, 0.95, TM('plaster', { rough: 0.7, color: 0x9bb0b0 }), 2.34, 1.02, -2.6 - di2 * 2.6); }
  var doorB1 = G(r1.grp, 2.34, 0, -5.2); REG(w, 'doorB', doorB1);
  B(doorB1, 0.07, 2.05, 0.95, TM('plaster', { rough: 0.7, color: 0x9bb0b0 }), 0, 1.02, -0.475);
  B(doorB1, 0.05, 0.25, 0.55, new THREE.MeshBasicMaterial({ color: 0x28353d }), -0.045, 1.95, -0.475);
  P(r1.grp, 4.8, 0.9, TM('plaster', { rough: 0.8, color: 0x8fb6b8, double: true }), 0, 1.15, r1.zc, 0, 0, 0).visible = false;
  wallPipe(r1, -2.3, 2.3, 0.92, r1.zb + 0.06, TM(null, { color: 0xb7c2c0, rough: 0.5, metal: 0.2 }));
  wallPipe(r1, -2.3, 2.3, 0.92, -3.4, TM(null, { color: 0xb7c2c0, rough: 0.5, metal: 0.2 })).rotation.y = Math.PI / 2;
  var wheelchair = useModel('wheelchair_01', r1.grp, 1.35, 0, -1.2, -0.6, 1.0); REG(w, 'wheelchair', wheelchair);
  for (var ci = 0; ci < 3; ci++) useModel('plastic_monobloc_chair_01', r1.grp, -1.85, 0, -4.4 - ci * 0.62, 1.4, 1.0);
  var spill = P(r1.grp, 1.3, 0.9, TM('g_dark_liquid', { rough: 0.12, metal: 0.1 }), 0.35, 0.02, -3.1, -Math.PI / 2, 0, 0.2); spill.visible = false; REG(w, 'spill', spill);
  var ws = useModel('WetFloorSign_01', r1.grp, -0.7, 0, -3.2, 0.3, 1.0); ws.visible = false; REG(w, 'wetSign', ws);
  var tv = P(r1.grp, 1.15, 0.65, TM('g_monitor_ui', { rough: 0.35, emissive: 0x0b2432, ei: 0.9 }), -2.3, 2.0, -4.4, 0, Math.PI / 2, 0); REG(w, 'tv', tv);
  B(r1.grp, 0.08, 0.78, 1.28, TM(null, { color: 0x15181c }), -2.36, 2.0, -4.4);
  addFig(w, r1.grp, 'fig_kim_corridor', 'g_kim_fig', 0.62, 1.8, 0.25, 0.95, -10.6, 0, 0.72);
  addFig(w, r1.grp, 'fig_kim_corridor2', 'g_kim_fig', 0.6, 1.75, -1.35, 0.92, -9.3, 0.05, 0.6);
  var scart = G(r1.grp, 1.8, 0, -4.3); REG(w, 'supplyCart', scart);
  B(scart, 0.55, 0.62, 0.45, TM('metal_plates', { rough: 0.45, metal: 0.4 }), 0, 0.5, 0);
  B(scart, 0.5, 0.2, 0.4, TM(null, { color: 0xd6d2c4, rough: 0.85 }), 0, 0.92, 0);
  for (var sw = 0; sw < 4; sw++) C(scart, 0.05, 0.05, 0.04, 8, TM(null, { color: 0x2c3134, rough: 0.8 }), (sw % 2 ? 0.2 : -0.2), 0.05, sw < 2 ? 0.16 : -0.16);
  C(scart, 0.02, 0.02, 0.5, 6, TM(null, { color: 0x8a9296, metal: 0.5 }), 0.32, 0.86, -0.1);
  var fbH = G(r1.grp, -2.33, 1.4, -3.4); REG(w, 'fireBox', fbH);
  B(fbH, 0.08, 0.68, 0.52, TM(null, { color: 0xb0241c, rough: 0.5 }), 0, 0, 0);
  P(fbH, 0.34, 0.34, TM(null, { color: 0xf0ece0, rough: 0.6 }), 0.045, 0.08, 0, 0, Math.PI / 2, 0);
  addHand(w, r1.grp, 'hand_corr', -2.32, 1.62, -2.6, Math.PI / 2, 0, 1.0);
  var phc = P(r1.grp, 0.6, 0.83, TM('g_posterH', { rough: 0.85 }), -2.32, 1.78, -2.4, 0, Math.PI / 2, 0); REG(w, 'posterH_corr', phc);
  P(r1.grp, 4.8, 0.3, TM('g_hazard', { rough: 0.85 }), 0, 0.016, 1.0, -Math.PI / 2, 0, 0);
  P(r1.grp, 0.7, 0.3, new THREE.MeshBasicMaterial({ color: 0x1a8a50 }), 0, 2.5, r1.zb + 0.06, 0, 0, 0);
  useModel('metal_stool_01', r1.grp, 1.9, 0, -5.4, 0.2, 1.0);
  B(r1.grp, 0.5, 0.75, 0.35, TM('metal_plates', { rough: 0.5, metal: 0.3 }), -2.0, 0.38, -1.2);
  // ---------------- CAM 2: 수술실 ----------------
  var r2 = room(w, 2, { floor: 'tiles_hospital', wall: 'plaster', wallTint: 0xb7c8c8, lights: [[-1.6, 3.05, -1.0, 0xe6f4ff, 0.8, 14], [1.8, 3.05, -2.2, 0xdff0ff, 0.65, 14]] });
  sign(w, r2, 'g_signH', 2);
  // operating table
  var ot = G(r2.grp, 0, 0, -1.7);
  C(ot, 0.28, 0.42, 0.6, 16, TM('metal_plates', { rough: 0.4, metal: 0.5 }), 0, 0.3, 0);
  B(ot, 0.95, 0.1, 2.1, TM(null, { color: 0x8d9aa0, rough: 0.5, metal: 0.3 }), 0, 0.82, 0);
  B(ot, 0.88, 0.12, 1.95, TM(null, { color: 0xd2dde0, rough: 0.9 }), 0, 0.93, 0);
  B(ot, 0.5, 0.16, 0.38, TM(null, { color: 0xcdd9dc, rough: 0.95 }), 0, 1.02, -0.78);
  B(ot, 0.42, 0.2, 1.25, TM(null, { color: 0xc4d2d4, rough: 0.95 }), 0, 1.06, 0.1);
  S(ot, 0.11, TM(null, { color: 0xb7c6c8, rough: 0.9 }), 0, 1.1, -0.62);
  // surgical lamp (spin amp)
  var slamp = G(r2.grp, 0, 3.2, -1.9); REG(w, 'surgicalLamp', slamp);
  C(slamp, 0.06, 0.06, 0.75, 10, TM(null, { color: 0xa7b0b4, metal: 0.5 }), 0, -0.37, 0);
  C(slamp, 0.52, 0.58, 0.16, 20, TM(null, { color: 0xc9d2d4, metal: 0.3, rough: 0.4 }), 0, -0.82, 0);
  var lampFace = C(slamp, 0.44, 0.44, 0.03, 20, new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xfff2cc, emissiveIntensity: 2.4, roughness: 0.3 }), 0, -0.91, 0);
  slamp.userData.anchorY = -0.8;
  // trayKit (move)
  var tray = G(r2.grp, 1.55, 0, -2.35); REG(w, 'trayKit', tray);
  C(tray, 0.03, 0.03, 0.95, 8, TM(null, { color: 0x9aa4a8, metal: 0.6 }), 0, 0.48, 0);
  B(tray, 0.7, 0.06, 0.45, TM(null, { color: 0x1c2226, metal: 0.2, rough: 0.7 }), 0, 0.97, 0);
  B(tray, 0.62, 0.04, 0.38, TM(null, { color: 0xb9c4c8, metal: 0.7, rough: 0.3 }), 0, 1.02, 0);
  for (var ti = 0; ti < 4; ti++) B(tray, 0.035, 0.02, 0.3, TM(null, { color: ti % 2 ? 0xd8dde0 : 0x8c9498, metal: 0.8, rough: 0.25 }), -0.2 + ti * 0.13, 1.055, 0.02, ti * 0.2 - 0.3);
  // vitals monitor (swap)
  var vtMat = swappable(w, 'screen_vitals', new THREE.MeshStandardMaterial({ map: TEX.g_monitor_ui, roughness: 0.35, emissive: 0x0a2028, emissiveIntensity: 0.9 }), TEX.g_monitor_ui);
  B(r2.grp, 0.72, 0.48, 0.06, TM(null, { color: 0x15181c }), 2.55, 1.65, -1.9, -0.5);
  P(r2.grp, 0.6, 0.36, vtMat, 2.52, 1.65, -1.85, 0, -0.5, 0);
  C(r2.grp, 0.04, 0.04, 0.9, 8, TM(null, { color: 0x9aa4a8, metal: 0.5 }), 2.85, 0.45, -1.75);
  useModel('metal_stool_01', r2.grp, -1.25, 0, -1.6, 0.4, 1.0);
  useModel('metal_stool_01', r2.grp, 1.85, 0, -0.9, -0.2, 1.0);
  B(r2.grp, 1.4, 0.9, 0.5, TM('metal_plates', { rough: 0.45, metal: 0.35 }), -3.5, 1.0, -3.0, 0.2);
  for (var si2 = 0; si2 < 3; si2++) B(r2.grp, 0.36, 0.06, 0.4, TM(null, { color: 0xbfc9cc, metal: 0.4 }), -3.75, 0.92, -2.25 + si2 * 0.08);
  B(r2.grp, 1.1, 1.9, 0.5, TM('metal_plates', { rough: 0.5, metal: 0.3 }), 3.6, 0.95, -3.0, -0.25);
  P(r2.grp, 0.4, 0.3, new THREE.MeshBasicMaterial({ color: 0x0b1418 }), 3.44, 1.62, -2.72, 0, -0.25, 0);
  useModel('hanging_industrial_lamp', r2.grp, -2.2, 3.14, -0.8, 0.2, 0.8, true);
  clockOnWall(w, r2, -2.95, 2.78, r2.zb + 0.035, 'clockHands');
  var hce = useModel('plastic_monobloc_chair_01', r2.grp, -2.0, 0, -2.55, 0.5, 1.0); hce.visible = false; REG(w, 'chair_extra', hce);
  P(r2.grp, 4.0, 0.3, TM('g_hazard', { rough: 0.85 }), 0, 0.016, 0.9, -Math.PI / 2, 0, 0);
  var bsn = G(r2.grp, -2.5, 0, -1.55); REG(w, 'basinStand', bsn);
  C(bsn, 0.025, 0.03, 0.85, 10, TM(null, { color: 0x9aa4a8, metal: 0.6, rough: 0.35 }), 0, 0.43, 0);
  C(bsn, 0.3, 0.26, 0.12, 16, TM(null, { color: 0xc9d2d4, metal: 0.4, rough: 0.35 }), 0, 0.9, 0);
  C(bsn, 0.3, 0.3, 0.03, 16, TM(null, { color: 0x7c2a22, rough: 0.5 }), 0, 0.98, 0);
  for (var bw = 0; bw < 3; bw++) C(bsn, 0.03, 0.03, 0.06, 8, TM(null, { color: 0x9aa4a8, metal: 0.5 }), 0, 0.03, 0);
  var o2 = G(r2.grp, -1.35, 0, -2.5); REG(w, 'o2tank', o2);
  C(o2, 0.14, 0.14, 0.82, 16, TM(null, { color: 0x2f7a52, metal: 0.4, rough: 0.45 }), 0, 0.45, 0);
  S(o2, 0.14, TM(null, { color: 0x2f7a52, metal: 0.4, rough: 0.45 }), 0, 0.86, 0).scale.y = 0.6;
  C(o2, 0.035, 0.035, 0.12, 8, TM(null, { color: 0xb8c0c4, metal: 0.7 }), 0, 0.96, 0);
  C(o2, 0.06, 0.06, 0.05, 12, TM(null, { color: 0xd8dde0, metal: 0.5 }), 0.11, 0.92, 0).rotation.z = Math.PI / 2;
  var bktO = C(r2.grp, 0.17, 0.14, 0.3, 14, TM(null, { color: 0xd8b21c, rough: 0.6 }), -0.95, 0.15, -1.05); REG(w, 'bucketOr', bktO);
  // ---------------- CAM 3: 영안실 ----------------
  var r3 = room(w, 3, { floor: 'tiles_hospital', wall: 'plaster', wallTint: 0x9aa6ac, lights: [[-1.5, 2.95, -1.4, 0xa9c2e6, 0.85, 13], [1.6, 2.95, -2.4, 0x9cb8de, 0.6, 13]] });
  sign(w, r3, 'g_signH', 3);
  // drawer bank
  B(r3.grp, 3.9, 2.15, 0.25, TM('metal_plates', { rough: 0.5, metal: 0.4, color: 0xb7bdc0 }), 0, 1.15, -3.55);
  var drawerBase = new THREE.MeshStandardMaterial({ color: 0x9fa7aa, metalness: 0.5, roughness: 0.45 });
  for (var col = 0; col < 3; col++) for (var row = 0; row < 2; row++) {
    var dx = -1.25 + col * 1.25, dy = 0.68 + row * 0.86;
    if ((col === 1 && row === 1) || (col === 0 && row === 0)) continue;
    B(r3.grp, 1.12, 0.72, 0.1, drawerBase, dx, dy, -3.37);
    B(r3.grp, 0.34, 0.05, 0.05, TM(null, { color: 0x30363a, metal: 0.6 }), dx, dy + 0.12, -3.29);
    P(r3.grp, 0.3, 0.12, TM(null, { color: 0xd8d5c4, rough: 0.8 }), dx, dy - 0.2, -3.315, 0, 0, 0);
  }
  var drawerA = G(r3.grp, 0, 0.68 + 0.86, -3.33); REG(w, 'drawerA', drawerA);
  B(drawerA, 1.12, 0.72, 0.1, drawerBase, 0, 0, 0);
  B(drawerA, 0.34, 0.05, 0.05, TM(null, { color: 0x30363a, metal: 0.6 }), 0, 0.12, 0.075);
  P(drawerA, 0.3, 0.12, TM(null, { color: 0xd8d5c4, rough: 0.8 }), 0, -0.2, 0.052, 0, 0, 0);
  var drawerB = G(r3.grp, -1.25, 0.68, -3.33); REG(w, 'drawerB', drawerB);
  B(drawerB, 1.12, 0.72, 0.1, drawerBase, 0, 0, 0);
  B(drawerB, 0.34, 0.05, 0.05, TM(null, { color: 0x30363a, metal: 0.6 }), 0, 0.12, 0.075);
  P(drawerB, 0.3, 0.12, TM(null, { color: 0xd8d5c4, rough: 0.8 }), 0, -0.2, 0.052, 0, 0, 0);
  // gurney
  var gur = G(r3.grp, -1.75, 0, -1.55);
  B(gur, 0.78, 0.08, 1.95, TM('metal_plates', { rough: 0.45, metal: 0.5 }), 0, 0.62, 0);
  B(gur, 0.7, 0.15, 1.85, TM(null, { color: 0xc3cfd2, rough: 0.92 }), 0, 0.74, 0);
  S(gur, 0.13, TM(null, { color: 0xb7c6c8, rough: 0.9 }), 0, 0.88, -0.72).scale.set(1, 0.8, 1.25);
  B(gur, 0.5, 0.16, 1.1, TM(null, { color: 0xbbc9cc, rough: 0.95 }), 0, 0.87, 0.2);
  [[-0.33, -0.85], [0.33, -0.85], [-0.33, 0.85], [0.33, 0.85]].forEach(function (p) { C(gur, 0.025, 0.025, 0.6, 8, TM(null, { color: 0x9aa4a8, metal: 0.6 }), p[0], 0.3, p[1]); });
  addFig(w, r3.grp, 'fig_kim_morgue', 'g_kim_fig', 0.6, 1.76, -1.75, 0.95, -0.35, 0.05, 0.86);
  useModel('metal_stool_01', r3.grp, 1.2, 0, -1.4, 0.2, 1.0);
  B(r3.grp, 0.9, 0.85, 0.5, TM('metal_plates', { rough: 0.5, metal: 0.35 }), 3.6, 0.42, -2.9);
  C(r3.grp, 0.22, 0.18, 0.16, 16, TM(null, { color: 0xc6cdd0, metal: 0.4, rough: 0.3 }), 3.6, 0.92, -2.9);
  C(r3.grp, 0.03, 0.03, 0.22, 8, TM(null, { color: 0x9aa4a8, metal: 0.6 }), 3.6, 1.05, -3.0);
  B(r3.grp, 0.42, 0.48, 0.42, TM(null, { color: 0x4a5a62, metal: 0.3 }), 2.9, 0.24, -1.2);
  B(r3.grp, 0.46, 0.05, 0.46, TM(null, { color: 0x39454b, metal: 0.3 }), 2.9, 0.5, -1.2);
  P(r3.grp, 0.3, 0.2, TM('g_hazard', { rough: 0.8 }), 2.9, 0.36, -0.993, 0, 0, 0);
  clockOnWall(w, r3, 2.9, 2.5, r3.zb + 0.035, null);
  var clp = B(r3.grp, 0.38, 0.03, 0.28, TM(null, { color: 0xc9a25a, rough: 0.6 }), -1.75, 0.845, -2.3, 0.3); REG(w, 'clipboard', clp);
  B(clp, 0.26, 0.012, 0.19, TM(null, { color: 0xf4f0e0, rough: 0.9 }), 0, 0.022, 0); B(clp, 0.09, 0.03, 0.04, TM(null, { color: 0x9aa2a6, metal: 0.6 }), 0, 0.03, -0.1);
  var g2 = G(r3.grp, 1.72, 0, -1.95); REG(w, 'gurney2', g2);
  B(g2, 0.72, 0.07, 1.85, TM('metal_plates', { rough: 0.45, metal: 0.5 }), 0, 0.62, 0);
  B(g2, 0.68, 0.13, 1.75, TM(null, { color: 0xc6d2d4, rough: 0.92 }), 0, 0.73, 0);
  B(g2, 0.46, 0.14, 0.3, TM(null, { color: 0xe0e8e6, rough: 0.95 }), 0, 0.84, -0.68);
  [[-0.3, -0.8], [0.3, -0.8], [-0.3, 0.8], [0.3, 0.8]].forEach(function (p) { C(g2, 0.024, 0.024, 0.58, 8, TM(null, { color: 0x9aa4a8, metal: 0.6 }), p[0], 0.29, p[1]); });
  var pkM = P(r3.grp, 0.5, 0.7, TM('g_posterK', { rough: 0.8 }), -2.95, 1.9, r3.zb + 0.04, 0, 0, 0); REG(w, 'posterK_morgue', pkM);
  P(r3.grp, 5.0, 0.3, TM('g_hazard', { rough: 0.85 }), 0, 0.016, 0.6, -Math.PI / 2, 0, 0);
  // fluorescent fixture foreground
  B(r3.grp, 1.2, 0.07, 0.18, new THREE.MeshStandardMaterial({ color: 0x22262e, emissive: 0xbfd8ff, emissiveIntensity: 0.8 }), 0, 2.85, -0.4);
  w.note = 'hospital';
  return finProps(w);
}

/* ===================== SCHOOL ===================== */
function buildSchool() {
  var w = newWorld('school');
  addCam(w, 0); addCam(w, 1); addCam(w, 2, 1.9, 1.4, 2.85); addCam(w, 3);
  // ---------------- CAM 0: 교실 ----------------
  var r0 = room(w, 0, { floor: 'linoleum', wall: 'plaster', wallTint: 0xc8c3b6, lights: [[-2.0, 3.05, -1.0, 0xfff0d6, 0.85, 14], [2.0, 3.05, -2.2, 0xffeccd, 0.7, 14]] });
  sign(w, r0, 'g_signS', 0);
  // blackboard (swap)
  var bbMat = swappable(w, 'blackboard', new THREE.MeshStandardMaterial({ map: TEX.g_blackboard, roughness: 0.85 }), TEX.g_blackboard);
  B(r0.grp, 4.75, 1.9, 0.06, TM(null, { color: 0x4a3520, rough: 0.7 }), 0, 1.95, r0.zb + 0.05);
  P(r0.grp, 4.5, 1.62, bbMat, 0, 1.98, r0.zb + 0.09, 0, 0, 0);
  B(r0.grp, 4.6, 0.07, 0.16, TM(null, { color: 0x6b4c2a }), 0, 1.05, r0.zb + 0.16);
  B(r0.grp, 0.05, 0.05, 0.05, TM(null, { color: 0xe6e2d4 }), 1.1, 1.11, r0.zb + 0.16);
  B(r0.grp, 0.14, 0.05, 0.06, TM(null, { color: 0x3b2f26 }), 1.35, 1.11, r0.zb + 0.16);
  clockOnWall(w, r0, -2.95, 2.82, r0.zb + 0.035, 'clockHands');
  // desks & chairs grid
  var rows = [-2.55, -1.45, -0.35];
  var cols = [-2.55, -0.85, 0.85, 2.55];
  rows.forEach(function (rz, ri) {
    var rowGrp = null;
    if (ri === 2) { rowGrp = G(r0.grp, 0, 0, 0); REG(w, 'deskRowC', rowGrp); }
    cols.forEach(function (cx, ci) {
      var parent = rowGrp || r0.grp;
      if (ri === 0) {
        B(parent, 0.62, 0.04, 0.46, TM('plaster', { color: 0xc9b48a, rough: 0.8 }), cx, 0.72, rz);
        var legM = TM(null, { color: 0x8a8f94, metal: 0.4 });
        B(parent, 0.54, 0.05, 0.04, legM, cx, 0.52, rz - 0.2); B(parent, 0.04, 0.72, 0.04, legM, cx - 0.26, 0.36, rz); B(parent, 0.04, 0.72, 0.04, legM, cx + 0.26, 0.36, rz);
        B(parent, 0.44, 0.04, 0.42, TM(null, { color: 0x6b7a86, rough: 0.7 }), cx, 0.44, rz + 0.62);
        B(parent, 0.44, 0.46, 0.04, TM(null, { color: 0x6b7a86, rough: 0.7 }), cx, 0.68, rz + 0.82);
        return;
      }
      useModel('SchoolDesk_01', parent, cx, 0, rz, Math.PI, 1.0);
      var ch = useModel('SchoolChair_01', parent, cx, 0, rz + 0.62, Math.PI, 1.0);
      if (ri === 1 && ci === 1) w.props.chair_student = ch;
    });
  });
  // if chair_student missing fallback (should not be)
  useModel('metal_office_desk', r0.grp, 2.4, 0, -3.1, 0.25, 1.0);
  B(r0.grp, 0.5, 0.06, 0.36, TM(null, { color: 0x7a6a4a }), 2.4, 0.78, -3.1, 0.25);
  // tv on wall corner
  var tv0 = P(r0.grp, 1.15, 0.65, TM('g_monitor_ui', { rough: 0.35, emissive: 0x0b2230, ei: 0.85 }), 2.9, 2.75, r0.zb + 0.1, 0, 0, 0); REG(w, 'tv0', tv0);
  B(r0.grp, 1.25, 0.75, 0.07, TM(null, { color: 0x14171b }), 2.9, 2.75, r0.zb + 0.05);
  // windows on right wall
  for (var wi = 0; wi < 3; wi++) {
    B(r0.grp, 0.06, 1.6, 1.45, TM(null, { color: 0x2a3038 }), 4.48, 1.85, -2.4 + wi * 1.9);
    P(r0.grp, 1.3, 1.45, new THREE.MeshStandardMaterial({ color: 0x101c30, emissive: 0x16294a, emissiveIntensity: 0.7, roughness: 0.25 }), 4.44, 1.85, -2.4 + wi * 1.9, 0, -Math.PI / 2, 0);
  }
  addFig(w, r0.grp, 'fig_window_shadow', 'g_kim_sil', 0.58, 1.3, 4.42, 1.95, -0.5, -Math.PI / 2, 0.8);
  addFig(w, r0.grp, 'fig_kim_seat', 'g_kim_fig', 0.62, 1.05, -2.55, 1.12, -2.55, 0.06, 0.95);
  var bkEx = G(r0.grp, 0.85 + 0.14, 0.78, -0.35 + 0.12);
  B(bkEx, 0.26, 0.05, 0.34, TM(null, { color: 0x8a2f2f, rough: 0.7 }), 0, 0, 0, 0.4); B(bkEx, 0.24, 0.035, 0.32, TM(null, { color: 0xe6dfc8, rough: 0.9 }), 0.01, 0.045, 0, 0.15);
  bkEx.visible = false; REG(w, 'book_extra', bkEx);
  addFig(w, r0.grp, 'fig_window_shadow2', 'g_kim_sil', 0.58, 1.3, 4.42, 1.95, 1.4, -Math.PI / 2, 0.8);
  var ext = G(r0.grp, -3.95, 0, -3.4); REG(w, 'extinguisher', ext);
  C(ext, 0.09, 0.09, 0.46, 12, TM(null, { color: 0xb01f1f, rough: 0.45, metal: 0.3 }), 0, 0.3, 0);
  C(ext, 0.03, 0.03, 0.1, 8, TM(null, { color: 0x222222 }), 0, 0.58, 0);
  B(ext, 0.5, 0.06, 0.5, TM('metal_plates', { rough: 0.6, metal: 0.3 }), -3.95, 0.04, -3.4);
  // extraDesk
  var exd = G(r0.grp, -2.3, 0, 1.55); REG(w, 'extraDesk', exd); exd.visible = false;
  useModel('SchoolDesk_01', exd, 0, 0, 0, Math.PI, 1.0);
  useModel('SchoolChair_01', exd, 0, 0, 0.62, Math.PI, 1.0);
  // books & details on a few desks
  for (var bk = 0; bk < 6; bk++) B(r0.grp, 0.24, 0.045, 0.32, TM(null, { color: [0x7a3b2e, 0x2e4d7a, 0x3d6b45, 0x7a6b2e, 0x5b3a72, 0x8a5a22][bk] }), cols[bk % 4] + 0.15, 0.78, rows[bk % 3] + (bk % 2 ? -0.1 : 0.12), bk * 0.5);
  B(r0.grp, 0.9, 0.4, 0.4, TM('metal_plates', { rough: 0.55, metal: 0.3 }), -3.7, 0.2, 1.6);
  P(r0.grp, 6.0, 0.3, TM('g_hazard', { rough: 0.85 }), 0, 0.016, 1.7, -Math.PI / 2, 0, 0);
  B(r0.grp, 0.1, 2.15, 0.95, TM('plaster', { rough: 0.75, color: 0x8f7a5f }), -4.42, 1.07, 1.9);
  var globe = G(r0.grp, 2.2, 0.79, -3.05); REG(w, 'globe', globe);
  C(globe, 0.07, 0.09, 0.03, 14, TM(null, { color: 0x4a3a2a, rough: 0.6 }), 0, 0.015, 0);
  C(globe, 0.015, 0.02, 0.1, 8, TM(null, { color: 0x8a6a3a, rough: 0.5 }), 0, 0.08, 0);
  var gs = S(globe, 0.14, TM(null, { color: 0x2f6a9e, rough: 0.55 }), 0, 0.26, 0); gs.rotation.z = 0.35;
  P(globe, 0.16, 0.05, TM(null, { color: 0x4f8a4a, rough: 0.7 }), 0.02, 0.27, 0.135, 0, 0, 0.3);
  var ps = P(r0.grp, 0.6, 0.83, TM('g_posterS', { rough: 0.85 }), -4.4, 1.78, -2.8, 0, Math.PI / 2, 0); REG(w, 'poster_s', ps);
  var bp = G(r0.grp, 0.85, 0.46, -0.78); REG(w, 'backpack', bp);
  B(bp, 0.32, 0.42, 0.2, TM(null, { color: 0x2c3f66, rough: 0.85 }), 0, 0.21, 0);
  B(bp, 0.26, 0.16, 0.06, TM(null, { color: 0x24334f, rough: 0.85 }), 0, 0.16, 0.13);
  B(bp, 0.06, 0.3, 0.03, TM(null, { color: 0x1c263c, rough: 0.8 }), -0.11, 0.24, 0.115); B(bp, 0.06, 0.3, 0.03, TM(null, { color: 0x1c263c, rough: 0.8 }), 0.11, 0.24, 0.115);
  // ---------------- CAM 1: 복도 ----------------
  var r1 = room(w, 1, { W: 4.8, D: 13, H: 3.0, floor: 'linoleum', wall: 'plaster', wallTint: 0xc7c0ac, lights: [[0, 2.8, -1.4, 0xfff0d8, 0.85, 12], [0, 2.8, -6.8, 0xffe9c8, 0.7, 12]] });
  sign(w, r1, 'g_signS', 1);
  // lockers along left wall
  for (var lc = 0; lc < 5; lc++) for (var lr = 0; lr < 2; lr++) {
    var lz = -1.2 - lc * 0.52; if (lc === 1 && lr === 1) continue;
    B(r1.grp, 0.1, 0.78, 0.48, TM('metal_plates', { rough: 0.35, metal: 0.55, color: 0x8c9a8f }), -2.32, 0.62 + lr * 0.8, lz);
    for (var vv = 0; vv < 3; vv++) B(r1.grp, 0.02, 0.02, 0.3, TM(null, { color: 0x2b332e }), -2.265, 0.85 + lr * 0.8 + vv * 0.05, lz);
    B(r1.grp, 0.03, 0.09, 0.05, TM(null, { color: 0x33393a, metal: 0.6 }), -2.26, 0.62 + lr * 0.8, lz + 0.16);
  }
  var lockerD = G(r1.grp, -2.26, 1.42, -1.72); REG(w, 'lockerD', lockerD);
  B(lockerD, 0.05, 0.78, 0.48, TM('metal_plates', { rough: 0.35, metal: 0.55, color: 0x9caa9f }), 0, 0, 0.24);
  B(lockerD, 0.05, 0.09, 0.05, TM(null, { color: 0x33393a, metal: 0.6 }), 0.035, 0, 0.4);
  for (var vv2 = 0; vv2 < 3; vv2++) B(lockerD, 0.025, 0.02, 0.3, TM(null, { color: 0x2b332e }), 0.03, 0.2 + vv2 * 0.05, 0.24);
  // right wall doors + trophy + notice + extinguisher
  for (var dr = 0; dr < 3; dr++) { B(r1.grp, 0.08, 2.05, 0.95, TM('plaster', { rough: 0.75, color: 0x8f7a5f }), 2.34, 1.02, -2.8 - dr * 3.2); B(r1.grp, 0.05, 0.25, 0.55, new THREE.MeshBasicMaterial({ color: 0x28353d }), 2.29, 1.95, -2.8 - dr * 3.2); }
  B(r1.grp, 0.5, 0.06, 1.5, TM(null, { color: 0x4a3a24 }), 2.05, 1.38, -3.2);
  var trophy = G(r1.grp, 2.05, 1.41, -3.2); REG(w, 'trophy', trophy);
  B(trophy, 0.3, 0.08, 0.3, TM(null, { color: 0x2b2420 }), 0, 0.04, 0);
  C(trophy, 0.035, 0.06, 0.16, 10, TM(null, { color: 0xd9a520, metal: 0.85, rough: 0.25 }), 0, 0.16, 0);
  C(trophy, 0.12, 0.06, 0.2, 14, TM(null, { color: 0xd9a520, metal: 0.85, rough: 0.22 }), 0, 0.33, 0);
  C(trophy, 0.13, 0.13, 0.02, 14, TM(null, { color: 0x8a6a14, metal: 0.8 }), 0, 0.235, 0);
  useModel('SchoolChair_01', r1.grp, 2.05, 0.0, -0.6, Math.PI * 0.5, 1.0);
  var npMat = swappable(w, 'noticePhoto', new THREE.MeshStandardMaterial({ map: TEX.g_notice_kim, roughness: 0.85 }), TEX.g_notice_kim);
  B(r1.grp, 0.05, 1.08, 1.08, TM(null, { color: 0x4a3a24 }), 2.36, 1.85, -5.3);
  P(r1.grp, 0.9, 0.9, npMat, 2.32, 1.85, -5.3, 0, -Math.PI / 2, 0);
  extBox(w, r1, 2.15, -1.6);
  wallPipe(r1, -2.3, 2.3, 2.78, r1.zb + 0.08, TM(null, { color: 0x8a9094, metal: 0.4 }));
  addFig(w, r1.grp, 'fig_kim_corridor', 'g_kim_fig', 0.62, 1.8, 0.15, 0.95, -10.8, 0, 0.7);
  useModel('SchoolChair_01', r1.grp, -1.9, 0.0, -5.4, 0.4, 1.0);
  useModel('SchoolChair_01', r1.grp, -1.85, 0.62, -5.4, 0.4, 1.0);
  var ccs = useModel('SchoolChair_01', r1.grp, -1.5, 0, -2.4, 0.6, 1.0); ccs.visible = false; REG(w, 'chair_corr_s', ccs);
  P(r1.grp, 4.8, 0.3, TM('g_hazard', { rough: 0.85 }), 0, 0.016, 1.1, -Math.PI / 2, 0, 0);
  P(r1.grp, 0.7, 0.3, new THREE.MeshBasicMaterial({ color: 0x1a8a50 }), 0, 2.5, r1.zb + 0.06, 0, 0, 0);
  for (var dw = 0; dw < 3; dw++) P(r1.grp, 0.9, 1.3, new THREE.MeshStandardMaterial({ color: 0x101c30, emissive: 0x16294a, emissiveIntensity: 0.6 }), 2.42, 1.75, -1.4 - dw * 3.2, 0, -Math.PI / 2, 0);
  var fnt = G(r1.grp, -2.05, 0, -4.6); REG(w, 'fountain', fnt);
  B(fnt, 0.42, 0.86, 0.46, TM('metal_plates', { rough: 0.5, metal: 0.4, color: 0xb7c0c4 }), 0, 0.43, 0);
  C(fnt, 0.25, 0.2, 0.08, 14, TM(null, { color: 0xd2dadc, rough: 0.3 }), 0.12, 0.9, 0);
  C(fnt, 0.025, 0.025, 0.14, 8, TM(null, { color: 0x9aa2a6, metal: 0.7 }), 0.18, 0.98, -0.05);
  B(fnt, 0.06, 0.2, 0.04, TM(null, { color: 0xd2542a, rough: 0.5 }), 0.26, 1.0, 0.06);
  var psc = P(r1.grp, 0.6, 0.83, TM('g_posterS', { rough: 0.85 }), 2.31, 1.8, -3.9, 0, -Math.PI / 2, 0); REG(w, 'posterS_corr', psc);
  var bc = C(r1.grp, 0.17, 0.14, 0.42, 14, TM(null, { color: 0x4a5a52, metal: 0.25, rough: 0.6 }), 1.35, 0.21, -3.6); REG(w, 'bin_corr', bc);
  // ---------------- CAM 2: 체육관 ----------------
  var r2 = room(w, 2, { W: 12, D: 13, H: 5.6, floor: 'wood_floor', wall: 'plaster', wallTint: 0xb9b3a2, lights: [[-3.0, 5.2, -2.0, 0xfff2da, 0.9, 22], [3.0, 5.2, -2.0, 0xfff0d2, 0.9, 22], [0, 5.2, -7.0, 0xffeccb, 0.8, 20], [0, 5.2, 0.5, 0xfff3dd, 0.7, 18]] });
  sign(w, r2, 'g_signS', 2);
  // floor lines
  var lineMat = new THREE.MeshBasicMaterial({ color: 0xd9d2bc });
  P(r2.grp, 10.6, 0.08, lineMat, 0, 0.012, -3.2, -Math.PI / 2, 0, 0);
  P(r2.grp, 0.08, 10.5, lineMat, 0, 0.012, -3.4, -Math.PI / 2, 0, 0);
  var circ = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.58, 40), lineMat); circ.rotation.x = -Math.PI / 2; circ.position.set(0, 0.012, -3.6); r2.grp.add(circ);
  // stage + curtains
  B(r2.grp, 10.5, 0.55, 2.3, TM('wood_floor', { rough: 0.7, color: 0x6b543a }), 0, 0.275, -9.3);
  B(r2.grp, 10.5, 3.6, 0.15, TM(null, { color: 0x241a1a }), 0, 2.3, -10.65);
  var curtMat = TM(null, { color: 0x5c1f22, rough: 0.95, double: true });
  P(r2.grp, 4.6, 3.4, curtMat, -2.85, 2.3, -10.5, 0, 0, 0);
  P(r2.grp, 4.6, 3.4, curtMat, 2.85, 2.3, -10.5, 0, 0, 0);
  P(r2.grp, 10.4, 0.5, TM(null, { color: 0x5c1f22, rough: 0.95 }), 0, 4.2, -10.45, 0, 0, 0);
  addFig(w, r2.grp, 'fig_kim_stage', 'g_kim_fig', 0.62, 1.78, 0.05, 2.2, -10.42, 0, 0.85);
  addFig(w, r2.grp, 'fig_kim_gym', 'g_kim_fig', 0.62, 1.8, 0.5, 0.95, -6.4, 0.05, 0.8);
  // hoops
  function hoop(w2, parent, x, z) {
    var sgn = Math.sign(x);
    C(parent, 0.07, 0.09, 3.6, 10, TM(null, { color: 0x8a8f94, metal: 0.5 }), x, 1.8, z);
    B(parent, 0.5, 0.07, 0.09, TM(null, { color: 0x8a8f94, metal: 0.5 }), x - sgn * 0.3, 3.52, z);
    B(parent, 0.06, 0.95, 1.5, TM(null, { color: 0xd8d5cc, rough: 0.6 }), x - sgn * 0.72, 3.3, z);
    B(parent, 0.02, 0.34, 0.5, TM(null, { color: 0xc23a2a, rough: 0.7 }), x - sgn * 0.755, 3.25, z);
  }
  hoop(null, r2.grp, 5.2, -4.2); hoop(null, r2.grp, -5.2, -4.2);
  var hp = G(r2.grp, 4.15, 3.02, -4.2); REG(w, 'hoop', hp);
  var rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 8, 20), TM(null, { color: 0xd2541f, rough: 0.5, metal: 0.3 })); rim.rotation.x = Math.PI / 2; hp.add(rim);
  for (var ni = 0; ni < 8; ni++) { var na = ni / 8 * Math.PI * 2; var nt = C(hp, 0.008, 0.008, 0.42, 5, TM(null, { color: 0xdcdcd2, rough: 0.9 }), Math.cos(na) * 0.22 - Math.cos(na) * 0.06, -0.22, Math.sin(na) * 0.22 - Math.sin(na) * 0.06); nt.rotation.z = Math.cos(na) * 0.3; nt.rotation.x = -Math.sin(na) * 0.3; }
  // bleachers left
  var bl = G(r2.grp, 0, 0, 0); REG(w, 'bleachers', bl);
  for (var bs = 0; bs < 4; bs++) B(bl, 0.9, 0.42 + bs * 0.42, 6.4, TM('wood_floor', { rough: 0.75, color: 0x7a5c3a }), -5.4 + bs * 0.85, 0.2 + bs * 0.42, -1.2);
  var cg = G(r2.grp, 1.6, 0, -1.4); REG(w, 'cone_gym', cg); cg.visible = false;
  C(cg, 0.035, 0.24, 0.62, 14, TM(null, { color: 0xe0621c, rough: 0.6 }), 0, 0.34, 0);
  B(cg, 0.5, 0.05, 0.5, TM(null, { color: 0xd8571a, rough: 0.6 }), 0, 0.03, 0);
  C(cg, 0.13, 0.16, 0.1, 14, TM(null, { color: 0xf0f0e8, rough: 0.5 }), 0, 0.34, 0);
  // stacked chairs & ball
  for (var sc = 0; sc < 4; sc++) useModel('SchoolChair_01', r2.grp, 3.8, 0.02 + sc * 0.06, 0.6, 0.3 + sc * 0.3, 1.0);
  var ball = S(r2.grp, 0.13, TM(null, { color: 0xc9601e, rough: 0.75 }), -1.2, 0.15, -1.4); ball.visible = false; REG(w, 'ball', ball);
  // wall bars + banners + lights
  for (var wb = 0; wb < 8; wb++) B(r2.grp, 3.2, 0.05, 0.05, TM(null, { color: 0x8a6a44, rough: 0.7 }), 4.6, 0.6 + wb * 0.36, -9.2, Math.PI / 2);
  B(r2.grp, 0.08, 3.0, 0.5, TM(null, { color: 0x8a6a44 }), 3.4, 1.9, -9.2, 0); B(r2.grp, 0.08, 3.0, 0.5, TM(null, { color: 0x8a6a44 }), 6.0, 1.9, -9.2, 0);
  P(r2.grp, 3.2, 1.1, TM('g_signS', { rough: 0.8 }), -4.0, 4.4, r2.zb + 0.05, 0, 0.15, 0);
  B(r2.grp, 0.18, 0.08, 4.0, new THREE.MeshStandardMaterial({ color: 0x20242c, emissive: 0xfff0d6, emissiveIntensity: 0.9, roughness: 0.5 }), 0, 5.5, -3.6);
  B(r2.grp, 0.18, 0.08, 4.0, new THREE.MeshStandardMaterial({ color: 0x20242c, emissive: 0xfff0d6, emissiveIntensity: 0.8, roughness: 0.5 }), -3.2, 5.5, -1.0, 0.5);
  B(r2.grp, 0.18, 0.08, 4.0, new THREE.MeshStandardMaterial({ color: 0x20242c, emissive: 0xfff0d6, emissiveIntensity: 0.8, roughness: 0.5 }), 3.2, 5.5, -6.6, -0.4);
  var sbMat = swappable(w, 'scoreboard', new THREE.MeshLambertMaterial({ map: TEX.g_monitor_ui, color: 0x9aa4a8 }), TEX.g_monitor_ui);
  B(r2.grp, 2.1, 0.95, 0.08, TM(null, { color: 0x15181c }), 0, 4.05, r2.zb + 0.07);
  var sb = P(r2.grp, 1.92, 0.8, sbMat, 0, 4.05, r2.zb + 0.12, 0, 0, 0); REG(w, 'scoreboard', sb);
  var bng = G(r2.grp, 2.6, 0, -5.6); REG(w, 'bench_gym', bng);
  B(bng, 1.6, 0.07, 0.42, TM('wood_floor', { rough: 0.75, color: 0x8a6a44 }), 0, 0.4, 0);
  B(bng, 0.08, 0.4, 0.38, TM(null, { color: 0x5a5f63, metal: 0.4 }), -0.65, 0.2, 0); B(bng, 0.08, 0.4, 0.38, TM(null, { color: 0x5a5f63, metal: 0.4 }), 0.65, 0.2, 0);
  var btl = G(r2.grp, 2.35, 0.44, -5.6); REG(w, 'bottles', btl);
  C(btl, 0.045, 0.045, 0.22, 10, TM(null, { color: 0x5a9ac4, rough: 0.25, transparent: true, opacity: 0.75 }), 0, 0.11, 0);
  C(btl, 0.02, 0.025, 0.05, 8, TM(null, { color: 0xd8e2e6, rough: 0.4 }), 0, 0.245, 0);
  C(btl, 0.045, 0.045, 0.22, 10, TM(null, { color: 0xc45a5a, rough: 0.25, transparent: true, opacity: 0.75 }), 0.16, 0.11, 0.1);
  C(btl, 0.02, 0.025, 0.05, 8, TM(null, { color: 0xd8e2e6, rough: 0.4 }), 0.16, 0.245, 0.1);
  // ---------------- CAM 3: 화장실 ----------------
  var r3 = room(w, 3, { floor: 'tiles_hospital', wall: 'plaster', wallTint: 0x8fa2a0, H: 3.0, lights: [[-1.0, 2.85, -1.2, 0xe2f4f6, 0.5, 12], [1.6, 2.85, -2.6, 0xd8eef2, 0.32, 12]] });
  sign(w, r3, 'g_signS', 3);
  // sinks + mirror on left wall
  for (var sk = 0; sk < 2; sk++) {
    var sp = r3.grp;
    if (sk === 0) { sp = G(r3.grp, 0, 0, 0); REG(w, 'sinkA', sp); }
    B(sp, 0.78, 0.18, 0.46, TM(null, { color: 0xd4dcdc, rough: 0.3 }), -2.75, 0.8, -2.2 + sk * 1.05);
    C(sp, 0.04, 0.05, 0.55, 10, TM(null, { color: 0xd4dcdc, rough: 0.3 }), -2.75, 0.55, -2.2 + sk * 1.05);
    C(sp, 0.025, 0.025, 0.22, 8, TM(null, { color: 0xaab2b6, metal: 0.7, rough: 0.25 }), -2.55, 0.98, -2.2 + sk * 1.05);
    B(sp, 0.06, 0.9, 0.85, TM(null, { color: 0x1f2a30 }), -2.96, 1.75, -2.2 + sk * 1.05);
    P(sp, 0.78, 0.82, new THREE.MeshStandardMaterial({ color: 0x6d7f88, rough: 0.12, metalness: 0.75 }), -2.92, 1.75, -2.2 + sk * 1.05, 0, Math.PI / 2, 0);
  }
  // mirror kim plane (figure)
  var mir = P(r3.grp, 0.7, 0.76, new THREE.MeshBasicMaterial({ map: TEX.g_kim_sil, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), -2.905, 1.72, -2.2, 0, Math.PI / 2, 0);
  mir.scale.x = -1; mir.visible = false; REG(w, 'mirror', mir);
  // stalls back wall
  var stallMat = TM(null, { color: 0x9aa8a6, rough: 0.7 });
  B(r3.grp, 0.08, 2.1, 1.6, stallMat, 0.95, 1.05, -3.5); B(r3.grp, 0.08, 2.1, 1.6, stallMat, 2.35, 1.05, -3.5); B(r3.grp, 3.4, 0.8, 0.08, stallMat, 1.35, 2.3, -2.9); B(r3.grp, 3.4, 0.08, 1.5, stallMat, 1.35, 2.25, -3.55);
  B(r3.grp, 2.4, 0.45, 0.5, TM(null, { color: 0xd6dede, rough: 0.3 }), 1.35, 0.24, -3.6);
  B(r3.grp, 0.06, 1.9, 0.06, stallMat, 0.95, 1.0, -2.85);
  var stallDoor = G(r3.grp, 1.35, 0, -2.86); REG(w, 'stallDoor', stallDoor);
  B(stallDoor, 0.62, 1.85, 0.05, TM(null, { color: 0x879492, rough: 0.7 }), -0.31, 1.05, 0);
  B(stallDoor, 0.05, 0.08, 0.07, TM(null, { color: 0x2a2f31, metal: 0.5 }), -0.56, 1.05, 0.05);
  B(r3.grp, 0.07, 1.85, 0.06, stallMat, 2.75, 1.0, -2.86);
  B(r3.grp, 0.06, 1.9, 0.06, stallMat, 2.75, 1.0, -3.0);
  // wet sign, bin, dryer, open floor clutter
  var ws3 = useModel('WetFloorSign_01', r3.grp, 0.45, 0, -0.5, 0.25, 1.0); ws3.visible = false; REG(w, 'wetSign', ws3);
  var trash = G(r3.grp, 2.95, 0, -0.2); REG(w, 'trash', trash);
  B(trash, 0.42, 0.62, 0.42, TM('metal_plates', { rough: 0.5, metal: 0.3 }), 0, 0.31, 0);
  B(trash, 0.46, 0.05, 0.46, TM(null, { color: 0x2f363b, rough: 0.6 }), 0, 0.64, 0);
  B(r3.grp, 0.36, 0.42, 0.2, TM(null, { color: 0xd7dee0, rough: 0.5 }), 3.6, 1.55, -2.0, -Math.PI / 2);
  for (var ti = 0; ti < 6; ti++) B(trash, 0.42, 0.05, 0.03, TM(null, { color: 0xb9c2c4, metal: 0.5 }), 0.01, 0.15 + ti * 0.08, 0.2, 0);
  wallPipe(r3, -3, 3, 2.9, r3.zb + 0.1, TM('metal_rust', { rough: 0.5, metal: 0.35 }));
  P(r3.grp, 3.0, 0.3, TM('g_hazard', { rough: 0.85 }), 1.4, 0.016, -2.4, -Math.PI / 2, 0, 0);
  B(r3.grp, 0.9, 0.5, 0.3, TM(null, { color: 0x3a4a50 }), -1.5, 0.25, 1.2);
  // fluorescent tube foreground
  B(r3.grp, 1.3, 0.06, 0.16, new THREE.MeshStandardMaterial({ color: 0x22262e, emissive: 0xdff4ff, emissiveIntensity: 0.9 }), 0, 2.92, -0.6);
  addHand(w, r3.grp, 'hand_mirror', -2.895, 1.62, -2.2, Math.PI / 2, 0, 0.9);
  var sd2 = G(r3.grp, 2.35, 0, -2.86); REG(w, 'stallDoor2', sd2);
  B(sd2, 0.62, 1.85, 0.05, TM(null, { color: 0x879492, rough: 0.7 }), -0.31, 1.05, 0);
  B(sd2, 0.05, 0.08, 0.07, TM(null, { color: 0x2a2f31, metal: 0.5 }), -0.56, 1.05, 0.05);
  var so = G(r3.grp, -2.86, 0, -3.3); REG(w, 'soap', so);
  B(so, 0.1, 0.24, 0.16, TM(null, { color: 0xe0e6e6, rough: 0.4 }), 0, 1.25, 0);
  B(so, 0.14, 0.05, 0.05, TM(null, { color: 0x8a969a, metal: 0.4 }), 0.08, 1.15, 0);
  var bktW = G(r3.grp, 1.55, 0, -2.2); REG(w, 'bucket_w', bktW);
  C(bktW, 0.18, 0.15, 0.34, 14, TM(null, { color: 0xd8b21c, metal: 0.2, rough: 0.6 }), 0, 0.17, 0);
  C(bktW, 0.022, 0.022, 1.2, 8, TM(null, { color: 0xb99a6a, rough: 0.8 }), 0.06, 0.65, 0.02);
  B(bktW, 0.26, 0.07, 0.18, TM(null, { color: 0xd4d8d2, rough: 0.95 }), 0.06, 0.09, 0.02);
  var pwt = P(r3.grp, 0.9, 0.24, TM('g_plate_school_3', { rough: 0.7 }), 0.3, 2.05, r3.zb + 0.035, 0, 0, 0); REG(w, 'plate_w', pwt);
  clockOnWall(w, r3, -0.95, 2.55, r3.zb + 0.035, 'clockW');
  w.note = 'school';
  return finProps(w);
}

function finProps(w) {
  Object.keys(w.props).forEach(function (k) {
    var o = w.props[k];
    o.userData.base = { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone(), v: o.visible };
    o.traverse(function (c) { if (c.isMesh && c.material) c.frustumCulled = true; });
  });
  w.lightsBase = w.lights.map(function (l) { return l.intensity; });
  w.props.anchor = w.props.anchor || null;
  return w;
}
function getWorld(id) {
  if (!WORLDS[id]) {
    try {
      WORLDS[id] = id === 'nuclear' ? buildNuclear() : id === 'hospital' ? buildHospital() : buildSchool();
    } catch (e) { window.__errs.push('world:' + id + ':' + (e && e.message)); throw e; }
  }
  return WORLDS[id];
}
/*RUNTIME_GAME*/

/* ===================== runtime part B: feed pipeline, audio, anomalies, states ===================== */
var renderer = null, glc = null, frozenC = null, feedC = null, feedX = null, fxTintR = null, fxTintC = null, frozenX = null;
var mode = 'loading', loadP = 0, progress = [], run = null, menuToast = '', menuToastUntil = 0;
var prevRaw = null, feedFrames = 0, lastFrameAt = 0, raf = 0, audioReady = false;
var fpsProbe = { t0: 0, feed: 0, ui: 0, feedFps: 0, uiFps: 0 };
var PROF = { render: 0, post: 0, osd: 0, blit: 0, hud: 0, over: 0 };
var AUD = { loops: {}, tick: null, log: [] };
var FONT = '"Noto Sans CJK KR","Noto Sans KR",sans-serif';
var MONO = '"Noto Sans Mono CJK KR","Noto Sans Mono",monospace';
var SERIF = '"Noto Serif CJK KR","Noto Serif KR",serif';
var NOISE = new Float32Array(1 << 16), Q5 = new Uint8Array(256);
(function () { var rr = obsRng(0xC0FFEE); for (var i = 0; i < NOISE.length; i++) NOISE[i] = rr() * 2 - 1; for (var v = 0; v < 256; v++) Q5[v] = Math.round(Math.round(v / 255 * 31) / 31 * 255); })();

function fit() {
  DPR = Math.min(1.5, window.devicePixelRatio || 1);
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  var s = Math.min(window.innerWidth / CW, window.innerHeight / CH);
  cv.style.width = Math.round(CW * s) + 'px'; cv.style.height = Math.round(CH * s) + 'px';
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
}
function evtPos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * CW, y: (e.clientY - r.top) / r.height * CH }; }
function rrect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }

/* ---------------- audio ---------------- */
function playOne(name, vol, rate) { try { var a = new Audio('assets/' + name + '.mp3'); a.volume = vol === undefined ? 0.7 : vol; if (rate) a.playbackRate = rate; var p = a.play(); if (p && p.catch) p.catch(function () {}); AUD.log.push(name); if (AUD.log.length > 20) AUD.log.shift(); return a; } catch (e) { return null; } }
function playLoop(slot, name, vol, rate) { stopLoop(slot); try { var a = new Audio('assets/' + name + '.mp3'); a.loop = true; a.volume = vol === undefined ? 0.5 : vol; if (rate) a.playbackRate = rate; var p = a.play(); if (p && p.catch) p.catch(function () {}); AUD.loops[slot] = a; AUD.log.push('loop:' + name); if (AUD.log.length > 20) AUD.log.shift(); } catch (e) {} }
function stopLoop(slot) { var a = AUD.loops[slot]; if (a) { try { a.pause(); a.currentTime = 0; } catch (e) {} delete AUD.loops[slot]; } }
function stopAllLoops() { Object.keys(AUD.loops).forEach(stopLoop); if (AUD.tick) { try { AUD.tick.pause(); AUD.tick.currentTime = 0; } catch (e) {} } }
function startMenuAudio() { audioReady = true; playLoop('bgm', 'bgm/menu_drone', 0.55); }

/* ---------------- progress / storage ---------------- */
function loadProgress() { try { progress = JSON.parse(localStorage.getItem('ry.obs.progress') || '[]'); if (!Array.isArray(progress)) progress = []; } catch (e) { progress = []; } }
function saveProgress() { try { localStorage.setItem('ry.obs.progress', JSON.stringify(progress)); } catch (e) {} }
function mapUnlocked(i) { return i === 0 || progress.indexOf(OBS_MAPS[i - 1].id) >= 0; }
function cardRect(i) { return { x: 45 + i * 300, y: 172, w: 270, h: 304 }; }

/* ---------------- GL init ---------------- */
function initGL() {
  if (!THREE_OK || renderer) { if (feedC) return; }
  if (!feedC) { feedC = document.createElement('canvas'); feedC.width = VW; feedC.height = VH; feedX = feedC.getContext('2d', { willReadFrequently: true }); }
  if (!frozenC) { frozenC = document.createElement('canvas'); frozenC.width = VW; frozenC.height = VH; frozenX = frozenC.getContext('2d'); }
  if (!fxTintR) { fxTintR = document.createElement('canvas'); fxTintR.width = VW; fxTintR.height = VH; fxTintC = document.createElement('canvas'); fxTintC.width = VW; fxTintC.height = VH; }
  if (!renderer && THREE_OK) {
    try {
      glc = document.createElement('canvas'); glc.width = VW; glc.height = VH;
      renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, alpha: false });
      renderer.setPixelRatio(1); renderer.setSize(VW, VH, false);
      renderer.outputEncoding = THREE.sRGBEncoding;
    } catch (e) { renderer = null; window.__errs.push('webgl:' + (e && e.message)); }
  }
}

/* ---------------- feed: low quality 25fps CCTV pipeline ---------------- */
function activeOnCam(kind, camIdx) { if (!run) return null; for (var i = 0; i < run.active.length; i++) { var a = run.active[i]; if (a.def.kind === kind && a.entry.cam === camIdx) return a; } return null; }
function activeRamen(camIdx) { return activeOnCam('ramen', camIdx); }
function activeTilt(camIdx) { return activeOnCam('tilt', camIdx); }

function drawOsd(ctx, map, camIdx, elapsed, now) {
  var hhmmss = obsFmtClock(elapsed), hh = hhmmss.slice(0, 2), mm = hhmmss.slice(3, 5), ss = hhmmss.slice(6, 8);
  ctx.save(); ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  ctx.font = 'bold 10px ' + MONO;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(5, 5, 156, 28);
  ctx.fillStyle = 'rgba(240,250,240,0.94)';
  ctx.fillText('CAM 0' + (camIdx + 1), 9, 8);
  ctx.fillText(map.cams[camIdx], 9, 20);
  ctx.textAlign = 'right';
  ctx.fillText(hh + ':' + mm + ':' + ss, VW - 22, 8);
  if (Math.floor(now / 600) % 2 === 0) { ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(VW - 14, 13, 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(240,250,240,0.8)'; ctx.fillText('REC', VW - 22, 20);
  ctx.restore();
}
function drawFeedOverlay(ctx, now) {
  // green-cyan CCTV tint + scanlines + vignette + rolling band
  ctx.save();
  ctx.fillStyle = 'rgba(96,255,170,0.045)'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (var y = 0; y < VH; y += 2) ctx.fillRect(0, y, VW, 1);
  var by = ((now / 1000 * 46) % (VH + 60)) - 60;
  var bg = ctx.createLinearGradient(0, by, 0, by + 46); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(0.5, 'rgba(255,255,255,0.06)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg; ctx.fillRect(0, by, VW, 46);
  var vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.32, VW / 2, VH / 2, VW * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  ctx.restore();
}
function renderRamenCam(ctx, elapsed) {
  var W = VW, H = VH;
  ctx.save(); ctx.fillStyle = '#120b07'; ctx.fillRect(0, 0, W, H);
  if (IMG.r_bg) ctx.drawImage(IMG.r_bg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(12,7,4,0.26)'; ctx.fillRect(0, 0, W, H);
  var grd = ctx.createLinearGradient(0, 172, 0, H); grd.addColorStop(0, '#3a2417'); grd.addColorStop(1, '#1c1009');
  ctx.fillStyle = grd; ctx.fillRect(0, 178, W, H - 178);
  ctx.fillStyle = 'rgba(255,214,150,0.12)'; ctx.fillRect(0, 178, W, 3);
  // stools
  ctx.fillStyle = '#2a1a10'; for (var i = 0; i < 4; i++) { ctx.fillRect(60 + i * 96, 232, 34, 12); ctx.fillRect(72 + i * 96, 244, 8, 26); }
  // pots
  [[136, 206, 30], [232, 198, 27], [332, 208, 31]].forEach(function (p) {
    ctx.fillStyle = '#18181a'; ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2], p[2] * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3a3d'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 3, p[2] * 0.86, p[2] * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(232,202,152,0.35)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 4, p[2] * 0.68, p[2] * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  });
  // mosaic photo ingredients in the center pot
  ([[-27, -9, IMG.r_hand], [1, -11, IMG.r_liver], [-25, 8, IMG.r_brain], [3, 8, IMG.r_heart]]).forEach(function (q, i) {
    if (!q[2]) return; ctx.drawImage(q[2], 232 + q[0], 198 + q[1] + Math.sin(elapsed / 320 + i) * 1.4, 25, 25);
  });
  // kim behind the counter (sway) + pulsing heart
  var beat = (elapsed % 860) / 860, bp = Math.exp(-beat * 9) + 0.55 * Math.exp(-Math.abs(beat - 0.3) * 14);
  if (IMG.g_kim_fig) { ctx.globalAlpha = 0.94; ctx.drawImage(IMG.g_kim_fig, 336 + Math.sin(elapsed / 1100) * 2.4, 44 + Math.sin(elapsed / 720) * 1.8, 118, 118); ctx.globalAlpha = 1; }
  if (IMG.r_heart) { var hs = 34 + 10 * bp; ctx.drawImage(IMG.r_heart, 398 - hs / 2, 104 - hs / 2, hs, hs); }
  // steam
  ctx.strokeStyle = 'rgba(240,230,220,0.12)'; ctx.lineWidth = 3;
  for (var s = 0; s < 3; s++) { ctx.beginPath(); var sx = 120 + s * 88; for (var y = 186; y > 56; y -= 10) ctx.lineTo(sx + Math.sin(y / 20 + elapsed / 240 + s) * 7, y); ctx.stroke(); }
  // dashed hatch + glow line
  ctx.fillStyle = 'rgba(255,180,90,0.10)'; ctx.fillRect(0, 0, W, 26);
  ctx.restore();
}
function renderFeedFrame(now) {
  if (!run || !feedX) return;
  var w = run.world, elapsed = run.elapsed;
  if (renderer) {
    var ramen = activeRamen(run.cam);
    if (ramen) renderRamenCam(feedX, elapsed);
    else {
      var cam = w.cams[run.cam] || w.cams[0];
      cam.quaternion.copy(cam.userData.baseQ);
      var tilt = activeTilt(run.cam);
      if (tilt) { var tp = Math.min(1, (elapsed - tilt.t0) / 4000); var te = tp * tp * (3 - 2 * tp); cam.rotateZ(-0.085 * te); cam.rotateX(0.04 * te); }
      for (var ri = 0; ri < w.rooms.length; ri++) w.rooms[ri].grp.visible = (ri === run.cam);
      for (var li = 0; li < w.lights.length; li++) w.lights[li].visible = (w.lights[li].userData.room === run.cam);
      var tR0 = performance.now();
      renderer.setSize(VW, VH, false);
      renderer.render(w.scene, cam);
      feedX.drawImage(glc, 0, 0);
      PROF.render = PROF.render * 0.9 + (performance.now() - tR0) * 0.1;
      cam.quaternion.copy(cam.userData.baseQ);
    }
  } else { feedX.fillStyle = '#0a0d12'; feedX.fillRect(0, 0, VW, VH); }
  // ---- low-quality post: ghosting, grain, block jitter, 5-bit quantize, chroma subsample/shift ----
  var tPost0 = performance.now();
  var img = feedX.getImageData(0, 0, VW, VH), d = img.data, rw = VW, rh = VH;
  var raw = new Uint8ClampedArray(d), rnd = obsRng((feedFrames * 2654435761) >>> 0);
  var bjw = rw >> 3, bj = new Float32Array(bjw * (rh >> 3));
  for (var bi = 0; bi < bj.length; bi++) bj[bi] = NOISE[(bi * 37 + feedFrames * 13) & 65535] * (NOISE[(bi * 101 + 7) & 65535] > 0.925 ? OBS_VIDEO.blockJitter * 2.4 : 0.8);
  var motion = 0, LN = OBS_VIDEO.lumaNoise, gA = 1 - OBS_VIDEO.ghost, gB = OBS_VIDEO.ghost;
  var nbase = (feedFrames * 1031) & 65535;
  for (var y = 0; y < rh; y++) {
    var rowN = (nbase + y * 131) & 65535, brow = (y >> 3) * bjw, row = y * rw;
    for (var x = 0; x < rw; x++) {
      var i = (row + x) * 4, n = NOISE[(rowN + x * 37) & 65535] * LN + bj[brow + (x >> 3)];
      var r = d[i], gg = d[i + 1], b = d[i + 2];
      if (prevRaw) {
        motion += Math.abs(r + gg + b - prevRaw[i] - prevRaw[i + 1] - prevRaw[i + 2]);
        r = r * gA + prevRaw[i] * gB; gg = gg * gA + prevRaw[i + 1] * gB; b = b * gA + prevRaw[i + 2] * gB;
      }
      if (x > 0) { var lr = d[i - 4], lg = d[i - 3], lb = d[i - 2]; r = r * 0.76 + lr * 0.24; gg = gg * 0.76 + lg * 0.24; b = b * 0.76 + lb * 0.24; }
      var q0 = r + n, q1 = gg + n * 0.9, q2 = b + n * 0.8;
      d[i] = Q5[q0 < 0 ? 0 : q0 > 255 ? 255 : q0 | 0];
      d[i + 1] = Q5[q1 < 0 ? 0 : q1 > 255 ? 255 : q1 | 0];
      d[i + 2] = Q5[q2 < 0 ? 0 : q2 > 255 ? 255 : q2 | 0];
    }
  }
  window.__feedMotion = prevRaw ? motion / (rw * rh * 3) : 0;
  feedX.putImageData(img, 0, 0);
  prevRaw = raw;
  PROF.post = PROF.post * 0.9 + (performance.now() - tPost0) * 0.1;
  // low-res OSD + overlay on feed canvas
  drawOsd(feedX, run.world ? run.map : OBS_MAPS[0], run.cam, elapsed, now);
  drawFeedOverlay(feedX, now);
  PROF.osd = PROF.osd * 0.9 + (performance.now() - tPost0 - PROF.post / 0.1 * 0.1) * 0.0; // placeholder
  // camera-switch tear
  if (now - run.camSwitchAt < 90) { feedX.fillStyle = 'rgba(0,0,0,0.45)'; feedX.fillRect(0, 0, rw, rh); for (var nb = 0; nb < 14; nb++) { feedX.fillStyle = 'rgba(255,255,255,0.12)'; feedX.fillRect(rnd() * rw, rnd() * rh, 20 + rnd() * 130, 2 + rnd() * 5); } }
  // interlace comb
  if (window.__feedMotion > 1.4 && (feedFrames % 5) < 2) { for (var ry = 1; ry < rh; ry += 2) feedX.drawImage(feedC, 0, ry, rw, 1, 1, ry, rw, 1); }
  feedFrames++;
}
function blitFeed() { g.imageSmoothingEnabled = true; g.drawImage(feedC, 0, 0, OBS_VIDEO.upW, OBS_VIDEO.upH); g.imageSmoothingEnabled = false; }

/* ---------------- anomalies ---------------- */
function swapTex(key) { var map = { static: 'g_static', dark: 'g_dark_liquid', flat: 'g_flatline', chalk: 'g_blackboard_chalk', kim: 'g_kim_photo' }; return TEX[map[key] || key] || null; }
function applyAnomaly(w, def, entry) {
  var a = def.arg || {}, kind = def.kind, prop = a.prop ? w.props[a.prop] : null;
  var api = { dy: 0.35, radius: 58, anchorVec: null, rect: null, tick: null, fix: function () {} };
  var camX = entry.cam * 60;
  if (prop) api.radius = 60;
  switch (kind) {
    case 'toggle': if (prop) { prop.visible = !!a.on; api.fix = function () { prop.visible = prop.userData.base.v; }; } break;
    case 'clone': if (prop) { prop.visible = true; api.fix = function () { prop.visible = prop.userData.base.v; }; } break;
    case 'move': if (prop) { var b = prop.userData.base; if (a.pos) prop.position.set(b.p.x + a.pos[0], b.p.y + a.pos[1], b.p.z + a.pos[2]); if (a.rotY !== undefined) prop.rotation.y = b.r.y + a.rotY; api.fix = function () { prop.position.copy(b.p); prop.rotation.copy(b.r); }; } break;
    case 'swap': { var m = w.mats[a.mat]; if (m) { var ntex = swapTex(a.tex); if (ntex) { m.map = ntex; m.color.setHex(0xffffff); m.needsUpdate = true; api.fix = function () { m.map = m.userData.baseMap || null; m.color.setHex(m.userData.baseColor); m.needsUpdate = true; }; } } } break;
    case 'lamp':
      if (a.lights === 'flicker') { w.lightsFlicker = true; api.anchorVec = new THREE.Vector3(camX, 1.6, -1.4); api.radius = 95; api.fix = function () { w.lightsFlicker = false; w.lights.forEach(function (l, i) { l.intensity = w.lightsBase[i] || l.intensity; }); }; }
      else if (prop) { var em = prop.material; prop.visible = true; if (a.color !== undefined) em.color.setHex(a.color); em.emissive = new THREE.Color(a.color || 0xff2a1a); em.emissiveIntensity = 2.2; api.fix = function () { prop.visible = prop.userData.base.v; em.emissiveIntensity = 0; }; api.dy = 0; }
      break;
    case 'figure': if (prop) { prop.visible = true; api.fix = function () { prop.visible = prop.userData.base.v; }; api.radius = 66; api.dy = 0; } break;
    case 'hand': if (prop) { prop.visible = true; api.fix = function () { prop.visible = prop.userData.base.v; }; api.radius = 52; api.dy = 0; } break;
    case 'spin': if (prop) { var b2 = prop.userData.base, axis = a.axis || 'z', baseV = b2.r[axis];
        if (a.amp) api.tick = function (tt) { prop.rotation[axis] = baseV + a.amp * Math.sin(tt / 1000 * a.speed * Math.PI * 2); };
        else api.tick = function (tt) { prop.rotation[axis] = baseV + tt / 1000 * a.speed; };
        api.fix = function () { prop.rotation[axis] = baseV; }; api.radius = 62; api.dy = 0.1; } break;
    case 'grow': if (prop) { var b3 = prop.userData.base, creaks = [false, false, false];
        api.tick = function (tt, pat) { var p = Math.min(1, tt / pat); prop.scale.copy(b3.s).multiplyScalar(1 + 2.2 * Math.pow(p, 1.25)); [0.08, 0.5, 0.86].forEach(function (fr, i) { if (!creaks[i] && p >= fr) { creaks[i] = true; playOne('sfx/creak', 0.4); } }); };
        api.fix = function () { prop.scale.copy(b3.s); }; api.radius = 66; api.dy = 0.45; } break;
    case 'whisper': api.rect = { x: 480, y: 424, rx: 462, ry: 44 }; playLoop('whisper', 'whisper/w' + (a.story || 0), 0.85); api.fix = function () { stopLoop('whisper'); }; break;
    case 'ramen': api.rect = { x: 480, y: 238, rx: 468, ry: 224 }; break;
    case 'tilt': api.rect = { x: 480, y: 238, rx: 468, ry: 224 }; break;
    case 'sit': if (prop) { var b4 = prop.userData.base; prop.visible = true; api.dy = 0.5;
        api.tick = function (tt, pat) { var p = Math.min(1, tt / pat), e = p * p * (3 - 2 * p); prop.rotation.x = b4.r.x - 1.15 * e; prop.position.y = b4.p.y + 0.2 * e; };
        api.fix = function () { prop.rotation.copy(b4.r); prop.position.copy(b4.p); prop.visible = b4.v; }; } break;
    case 'sound': if (prop) { prop.visible = !!a.on; playLoop('anom', 'sfx/' + a.sfx, 0.5); api.fix = function () { prop.visible = prop.userData.base.v; stopLoop('anom'); }; api.radius = 74; api.dy = 0; } break;
  }
  return api;
}
function spawnEntry(entry) {
  var def = obsAnomDef(run.mapId, entry.id); if (!def) return null;
  var impl = applyAnomaly(run.world, def, entry);
  var a = { entry: entry, def: def, impl: impl, t0: run.elapsed };
  run.active.push(a); return a;
}
function fixAnomaly(a) {
  try { a.impl.fix(); } catch (e) { window.__errs.push('fix:' + e.message); }
  var i = run.active.indexOf(a); if (i >= 0) run.active.splice(i, 1);
  run.fixed++; run.okFlashUntil = performance.now() + 420; playOne('sfx/report_ok', 0.6);
}
function submitReport(now) {
  if (!run || run.pending || now < run.cooldownUntil) return false;
  var r = run.report; if (r.room === null || r.room === undefined || !r.cat) return false;
  run.pending = { room: r.room, cat: r.cat, at: now, resolveAt: now + OBS_REPORT.delay };
  r.open = false; r.room = null; r.cat = null;
  playOne('sfx/glitch', 0.22);
  AUD.log.push('report:' + run.pending.room + ':' + run.pending.cat);
  return true;
}
function resolveReport(now) {
  var p = run.pending; if (!p) return; run.pending = null;
  var hitAnom = null;
  for (var i = 0; i < run.active.length; i++) { var a = run.active[i]; if (a.entry.cam === p.room && obsAnomCat(a.def) === p.cat) { hitAnom = a; break; } }
  if (hitAnom) {
    try { hitAnom.impl.fix(); } catch (e) { window.__errs.push('fix:' + e.message); }
    var ix = run.active.indexOf(hitAnom); if (ix >= 0) run.active.splice(ix, 1);
    run.fixed++; run.okFlashUntil = now + 520; run.cooldownUntil = now + OBS_REPORT.cdOk; run.lastResult = 'ok';
    run.toast = { text: '올바른 신고 — 이상현상 해결', color: '#7dffc0', until: now + 2200 };
    playOne('sfx/report_ok', 0.65); AUD.log.push('result:ok:' + hitAnom.def.id);
  } else {
    run.wrong++; run.cooldownUntil = now + OBS_REPORT.cdWrong; run.lastResult = 'wrong';
    run.toast = { text: '오신고 — ' + Math.round(OBS_REPORT.cdWrong / 1000) + '초 후 재보고 가능', color: '#ff8a7a', until: now + 2400 };
    playOne('sfx/report_wrong', 0.6); AUD.log.push('result:wrong');
  }
}
function tryOpenReport(now) {
  if (!run) return;
  if (run.pending) { run.toast = { text: '접수 확인 중… 결과를 기다리세요', color: '#e6c46a', until: now + 1400 }; return; }
  if (now < run.cooldownUntil) { run.toast = { text: '보고 대기 중 — ' + Math.ceil((run.cooldownUntil - now) / 1000) + '초', color: '#e6c46a', until: now + 1200 }; return; }
  run.report.open = true; run.report.room = null; run.report.cat = null;
}
var RB = { x: 822, y: 474, w: 120, h: 54 };
var PANEL = { x: 110, y: 34, w: 740, h: 430 };
function panelRects() {
  var out = [];
  for (var i = 0; i < 4; i++) out.push({ type: 'room', idx: i, x: 140 + (i % 2) * 358, y: 108 + Math.floor(i / 2) * 50, w: 338, h: 42 });
  for (var c = 0; c < OBS_CATS.length; c++) out.push({ type: 'cat', idx: c, x: 140 + (c % 3) * 226, y: 234 + Math.floor(c / 3) * 48, w: 210, h: 40 });
  out.push({ type: 'submit', x: 250, y: 354, w: 200, h: 50 });
  out.push({ type: 'cancel', x: 510, y: 354, w: 200, h: 50 });
  return out;
}
function drawReportPanel(now) {
  var map = run.map;
  g.fillStyle = 'rgba(0,0,0,0.66)'; g.fillRect(0, 0, CW, CH);
  g.fillStyle = '#0c1117'; rrect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); g.fill();
  g.lineWidth = 1.5; g.strokeStyle = '#3d4753'; rrect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ece5d5'; g.font = '700 24px ' + FONT; g.fillText('이상현상 신고', PANEL.x + 30, PANEL.y + 40);
  g.textAlign = 'right'; g.fillStyle = '#8a95a2'; g.font = '500 13px ' + FONT; g.fillText('접수 후 ' + Math.round(OBS_REPORT.delay / 1000) + '초 뒤 결과가 나옵니다', PANEL.x + PANEL.w - 30, PANEL.y + 38);
  g.textAlign = 'left'; g.fillStyle = '#c9a45c'; g.font = '700 15px ' + FONT; g.fillText('1. 발생한 방', 140, 96);
  g.fillText('2. 이상현상 종류', 140, 222);
  panelRects().forEach(function (r) {
    var on = false, label = '';
    if (r.type === 'room') { on = run.report.room === r.idx; label = 'CAM 0' + (r.idx + 1) + '   ' + map.cams[r.idx]; }
    else if (r.type === 'cat') { on = run.report.cat === OBS_CATS[r.idx].id; label = OBS_CATS[r.idx].label; }
    else if (r.type === 'submit') label = '신고 접수';
    else label = '취소';
    g.fillStyle = '#171d26'; rrect(r.x, r.y, r.w, r.h, 7); g.fill();
    if (on) { g.fillStyle = '#d95f3a'; rrect(r.x, r.y, r.w, r.h, 7); g.fill(); }
    g.lineWidth = on ? 2 : 1; g.strokeStyle = on ? '#ffb694' : '#39424e'; rrect(r.x, r.y, r.w, r.h, 7); g.stroke();
    g.textAlign = 'center'; g.font = '600 17px ' + FONT;
    if (r.type === 'submit') { var can = run.report.room !== null && !!run.report.cat; g.fillStyle = can ? '#c9a45c' : '#252c36'; rrect(r.x, r.y, r.w, r.h, 8); g.fill(); g.fillStyle = can ? '#15110a' : '#5c6772'; g.fillText(label, r.x + r.w / 2, r.y + 32); }
    else { g.fillStyle = on ? '#1b0e09' : (r.type === 'room' ? '#dfe5ea' : '#c6cfd8'); g.fillText(label, r.x + r.w / 2, r.y + 27); }
  });
  g.textAlign = 'center'; g.fillStyle = '#7c8794'; g.font = '400 13px ' + FONT;
  g.fillText('방과 종류가 모두 맞아야 해결됩니다 · 오신고 시 ' + Math.round(OBS_REPORT.cdWrong / 1000) + '초 동안 재보고 불가', 480, 436);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
function handlePanelClick(pos) {
  var rects = panelRects(), hit = null;
  for (var i = 0; i < rects.length; i++) { var r = rects[i]; if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) { hit = r; break; } }
  if (!hit) return;
  if (hit.type === 'room') { run.report.room = hit.idx; playOne('sfx/tick', 0.18); }
  else if (hit.type === 'cat') { run.report.cat = OBS_CATS[hit.idx].id; playOne('sfx/tick', 0.18); }
  else if (hit.type === 'cancel') { run.report.open = false; }
  else if (hit.type === 'submit') {
    if (run.report.room === null || !run.report.cat) { run.toast = { text: '방과 이상현상 종류를 모두 선택하세요', color: '#e6c46a', until: performance.now() + 1400 }; return; }
    submitReport(performance.now());
  }
}
function hitFor(a) {
  if (!run || a.entry.cam !== run.cam) return null;
  if (a.impl.rect) return a.impl.rect;
  var v = a.impl.anchorVec ? a.impl.anchorVec.clone() : null;
  if (!v && a.def.arg && a.def.arg.prop) { var p = run.world.props[a.def.arg.prop]; if (p) { v = new THREE.Vector3(); p.getWorldPosition(v); v.y += a.impl.dy || 0.3; } }
  if (!v) v = new THREE.Vector3(run.cam * 60, 1.55, -1.8);
  var cam = run.world.cams[run.cam]; if (!cam) return null;
  var pr = v.clone().project(cam); if (pr.z > 1) return null;
  return { x: (pr.x * 0.5 + 0.5) * CW, y: (-pr.y * 0.5 + 0.5) * CH, r: a.impl.radius || 58 };
}
function hitContains(h, x, y) { if (!h) return false; if (h.rx !== undefined) return Math.abs(x - h.x) <= h.rx && Math.abs(y - h.y) <= h.ry; var dx = x - h.x, dy = y - h.y; return dx * dx + dy * dy <= h.r * h.r; }
function updateAnomalies(now) {
  run.elapsed = now - run.t0;
  if (run.pending && now >= run.pending.resolveAt) resolveReport(now);
  while (run.idx < run.schedule.length && run.schedule[run.idx].t <= run.elapsed && run.active.length < 2) { spawnEntry(run.schedule[run.idx]); run.idx++; }
  for (var i = run.active.length - 1; i >= 0; i--) {
    var a = run.active[i], tt = run.elapsed - a.t0;
    if (a.impl.tick) { try { a.impl.tick(tt, a.entry.patience); } catch (e) { window.__errs.push('tick:' + e.message); } }
    if (tt >= a.entry.patience) { caught(a); return; }
  }
  if (run.elapsed >= OBS_DURATION) { endRun('clear'); return; }
  if (run.elapsed >= run.tickAt) {
    run.tickAt += 1000;
    if (AUD.tick) { try { AUD.tick.currentTime = 0; AUD.tick.volume = 0.22; var pr = AUD.tick.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }
  }
}

/* ---------------- caught / end ---------------- */
function makeTints(srcCanvas) {
  [['#ff2a1a', fxTintR], ['#1ad0ff', fxTintC]].forEach(function (pair) {
    var c = pair[1], x = c.getContext('2d');
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, VW, VH); x.drawImage(srcCanvas, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = pair[0]; x.fillRect(0, 0, VW, VH);
  });
}
function caught(anom) {
  if (mode !== 'play') return;
  mode = 'caught'; run.caughtAt = performance.now(); run.caughtAnom = anom; run.handDeclared = false;
  stopLoop('amb'); stopLoop('whisper'); stopLoop('anom'); stopAllAnomalyLoops();
  frozenX.drawImage(feedC, 0, 0); makeTints(frozenC);
  playLoop('buzzer', 'sfx/buzzer', 0.85, 1);
  AUD.log.push('caught:' + anom.entry.id);
}
function stopAllAnomalyLoops() { stopLoop('buzzer'); }
function drawGlitch(now, ct) {
  var rnd = obsRng((Math.floor(ct / 50) * 7919 + 13) >>> 0);
  g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  var y = 0, sy = VH / CH;
  while (y < CH) {
    var h = 20 + Math.floor(rnd() * 74), dx = rnd() < 0.55 ? (rnd() * 2 - 1) * 36 : 0;
    g.drawImage(frozenC, 0, y * sy, VW, Math.max(1, h * sy), dx, y, CW, h);
    y += h;
  }
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55;
  g.drawImage(fxTintR, 6 + rnd() * 8, 0, CW, CH); g.drawImage(fxTintC, -6 - rnd() * 8, 0, CW, CH);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(0,0,0,0.30)'; for (var s = 0; s < CH; s += 4) g.fillRect(0, s, CW, 2);
  for (var nb = 0; nb < 26; nb++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.26)'; g.fillRect(rnd() * CW, rnd() * CH, 30 + rnd() * 190, 4 + rnd() * 18); }
  var on = Math.floor(ct / 140) % 2 === 0;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = '900 66px ' + FONT; g.fillStyle = on ? '#ff2f1f' : '#f2f0e8';
  g.fillText(on ? '기록 중단' : 'SIGNAL LOST', 480 + (rnd() * 2 - 1) * 12, 292);
  g.font = '700 22px ' + MONO; g.fillStyle = '#f2f0e8'; g.fillText('CAM ERROR   --:--:--', 480, 338);
  if (rnd() < 0.16) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, 0, CW, CH); }
}
function drawHand(ct) {
  var t = ct - OBS_CAUGHT.freeze, frame = Math.min(35, Math.floor(t / OBS_CAUGHT.hand * 36));
  g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  var im = IMG['h' + frame];
  var jx = (frame % 2 ? 1 : -1) * (2 + (frame % 5)), jy = ((frame * 7) % 5 - 2) * 1.6;
  if (im) g.drawImage(im, jx, jy, CW + 4, CH + 4);
  if (frame < 2) { g.fillStyle = 'rgba(255,255,255,' + (frame === 0 ? 0.5 : 0.28) + ')'; g.fillRect(0, 0, CW, CH); }
}
function drawCaught(now) {
  if (!run || !run.caughtAt) return;
  var ct = now - run.caughtAt;
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.textBaseline = 'alphabetic';
  if (ct < OBS_CAUGHT.freeze) drawGlitch(now, ct);
  else if (ct < OBS_CAUGHT.freeze + OBS_CAUGHT.hand) {
    if (!run.handDeclared) { run.handDeclared = true; stopLoop('buzzer'); playOne('sfx/hand_impact', 1.0); playOne('sfx/scream', 0.9, 0.96); }
    drawHand(ct);
  } else if (ct < OBS_CAUGHT.freeze + OBS_CAUGHT.hand + OBS_CAUGHT.black) {
    g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
    var a = Math.min(1, (ct - OBS_CAUGHT.freeze - OBS_CAUGHT.hand) / 200);
    if (a < 1 && IMG.h35) { g.globalAlpha = 1 - a; g.drawImage(IMG.h35, 0, 0, CW, CH); g.globalAlpha = 1; }
  } else { endRun('caught'); }
}
function endRun(kind) {
  if (!run) return;
  run.active.slice().forEach(function (a) { try { a.impl.fix(); } catch (e) {} });
  if (run.world) { run.world.lightsFlicker = false; run.world.lights.forEach(function (l, i) { l.intensity = run.world.lightsBase[i] || l.intensity; }); run.world.cams.forEach(function (c) { c.quaternion.copy(c.userData.baseQ); }); }
  stopAllLoops();
  if (kind === 'clear') {
    if (progress.indexOf(run.mapId) < 0) { progress.push(run.mapId); saveProgress(); }
    AUD.log.push('clear:' + run.mapId);
    if (run.mapId === 'school' && EMBED && window.parent !== window) {
      mode = 'off'; run = null;
      try { window.parent.postMessage({ type: OBS_MESSAGES.done }, location.origin); } catch (e) {}
      return;
    }
    menuToast = '근무 종료 — ' + run.map.name + ' 통과'; menuToastUntil = performance.now() + 2400;
  } else {
    menuToast = '기록 중단 — ' + run.map.name; menuToastUntil = performance.now() + 1800;
  }
  mode = 'menu'; run = null;
  playLoop('bgm', 'bgm/menu_drone', 0.55);
}
function startRun(mapId, force) {
  var idx = OBS_MAPS.findIndex(function (m) { return m.id === mapId; });
  if (idx < 0 || (!force && !mapUnlocked(idx))) return false;
  if (run) { run.active.slice().forEach(function (a) { try { a.impl.fix(); } catch (e) {} }); }
  stopAllLoops();
  var w; try { w = getWorld(mapId); } catch (e) { window.__errs.push('start:' + (e && e.message)); return false; }
  initGL();
  run = { mapId: mapId, map: OBS_MAPS[idx], world: w, schedule: planAnomalies(mapId, (Date.now() ^ 0x5eed) & 0x7fffffff), idx: 0, active: [], fixed: 0, wrong: 0, cam: 0, t0: performance.now(), elapsed: 0, okFlashUntil: 0, wrongUntil: 0, tickAt: 1000, nextStutterAt: 7000 + Math.random() * 4000, stutterUntil: 0, camSwitchAt: -1e9, caughtAt: 0, handDeclared: false, lastFeedAt: 0, lastStutterFrame: 0, report: { open: false, room: null, cat: null }, pending: null, cooldownUntil: 0, lastResult: '', toast: null };
  if (!AUD.tick) AUD.tick = new Audio('assets/sfx/tick.mp3');
  prevRaw = null; feedFrames = 0;
  mode = 'play';
  playLoop('amb', 'amb/amb_' + mapId, 0.5, 1);
  return true;
}
function closeAll() {
  stopAllLoops(); if (raf) cancelAnimationFrame(raf); raf = 0;
  if (EMBED && window.parent !== window) { mode = 'off'; try { window.parent.postMessage({ type: OBS_MESSAGES.close }, location.origin); } catch (e) {} }
  else { mode = 'menu'; menuToast = ''; }
}

/* ---------------- drawing: menu / loading / HUD ---------------- */
function drawLoading() {
  g.fillStyle = '#05070a'; g.fillRect(0, 0, CW, CH);
  g.textAlign = 'center'; g.fillStyle = '#d9d4c6'; g.font = '700 44px ' + SERIF; g.fillText('관찰일지', 480, 246);
  g.fillStyle = '#2a3038'; g.fillRect(330, 282, 300, 6);
  g.fillStyle = '#c9a45c'; g.fillRect(330, 282, 300 * Math.max(0.02, Math.min(1, loadP)), 6);
  g.fillStyle = '#7c8794'; g.font = '400 15px ' + FONT; g.fillText('CCTV 자료 불러오는 중…', 480, 316);
}
function drawMenu(now) {
  var grd = g.createLinearGradient(0, 0, 0, CH); grd.addColorStop(0, '#07090d'); grd.addColorStop(1, '#0c0f15');
  g.fillStyle = grd; g.fillRect(0, 0, CW, CH);
  g.strokeStyle = 'rgba(255,255,255,0.022)'; g.lineWidth = 1;
  for (var x = 0; x < CW; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CH); g.stroke(); }
  for (var y = 0; y < CH; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y); g.stroke(); }
  // scanline grain
  g.fillStyle = 'rgba(0,0,0,0.16)'; for (var sl = 0; sl < CH; sl += 4) g.fillRect(0, sl, CW, 2);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ece5d5'; g.font = '700 72px ' + SERIF; g.fillText('관찰일지', 480, 108);
  g.fillStyle = '#c9a45c'; g.font = '600 15px ' + FONT; g.fillText('A N O M A L Y   W A T C H', 480, 142);
  g.fillStyle = '#2e343d'; g.fillRect(330, 156, 300, 1);
  for (var i = 0; i < 3; i++) {
    var r = cardRect(i), m = OBS_MAPS[i], unlocked = mapUnlocked(i), cleared = progress.indexOf(m.id) >= 0;
    var cg = g.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (unlocked) { cg.addColorStop(0, '#151a22'); cg.addColorStop(1, '#0b0f15'); } else { cg.addColorStop(0, '#0d1015'); cg.addColorStop(1, '#090b0f'); }
    g.fillStyle = cg; rrect(r.x, r.y, r.w, r.h, 10); g.fill();
    g.lineWidth = cleared ? 2.5 : 1.5; g.strokeStyle = cleared ? '#d8b46a' : unlocked ? '#c9a45c' : '#262c35'; rrect(r.x, r.y, r.w, r.h, 10); g.stroke();
    g.textAlign = 'left';
    g.fillStyle = unlocked ? '#c9a45c' : '#3a424c'; g.font = '700 15px ' + MONO; g.fillText('0' + (i + 1), r.x + 22, r.y + 36);
    g.fillStyle = unlocked ? '#f0ebdd' : '#4b545f'; g.font = '700 28px ' + SERIF; g.fillText(m.name, r.x + 22, r.y + 84);
    g.fillStyle = '#2a313a'; g.fillRect(r.x + 22, r.y + 100, r.w - 44, 1);
    for (var c = 0; c < 4; c++) {
      g.fillStyle = unlocked ? '#9fb0bd' : '#3a424c'; g.font = '500 15px ' + FONT; g.fillText('CAM 0' + (c + 1) + '  ' + m.cams[c], r.x + 22, r.y + 132 + c * 28);
    }
    g.fillStyle = unlocked ? '#7f8c99' : '#3a424c'; g.font = '400 13px ' + FONT; g.fillText('이상현상 ' + m.count + '건 · 10분 근무', r.x + 22, r.y + 254);
    if (cleared) { g.fillStyle = '#d8b46a'; g.font = '700 14px ' + FONT; g.textAlign = 'right'; g.fillText('통과', r.x + r.w - 22, r.y + 36); g.textAlign = 'left'; }
    if (!unlocked) {
      g.fillStyle = 'rgba(4,6,9,0.74)'; rrect(r.x, r.y, r.w, r.h, 10); g.fill();
      g.textAlign = 'center'; g.fillStyle = '#5d6874'; g.font = '700 20px ' + FONT; g.fillText('잠김', r.x + r.w / 2, r.y + r.h / 2 - 6);
      g.font = '400 13px ' + FONT; g.fillText('이전 구역을 통과해야 합니다', r.x + r.w / 2, r.y + r.h / 2 + 20);
      // padlock glyph
      g.strokeStyle = '#5d6874'; g.lineWidth = 3; g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h / 2 - 62, 13, Math.PI, 0); g.stroke();
      g.fillStyle = '#5d6874'; g.fillRect(r.x + r.w / 2 - 20, r.y + r.h / 2 - 62, 40, 30);
    } else {
      g.textAlign = 'right'; g.fillStyle = '#6f7d8b'; g.font = '500 12px ' + FONT; g.fillText('클릭하여 근무 시작', r.x + r.w - 22, r.y + r.h - 16); g.textAlign = 'left';
    }
  }
  g.textAlign = 'center'; g.fillStyle = '#6c7885'; g.font = '400 14px ' + FONT;
  g.fillText('이상현상을 발견하면 그 화면을 클릭해 보고하세요 · 오신고는 남은 시간 -5초', 480, 508);
  // toast
  if (now < menuToastUntil && menuToast) {
    g.font = '700 24px ' + FONT; var tw = g.measureText(menuToast).width + 70;
    g.fillStyle = 'rgba(8,11,15,0.86)'; rrect(480 - tw / 2, 480, tw, 46, 8); g.fill();
    g.strokeStyle = '#3a4450'; g.lineWidth = 1; rrect(480 - tw / 2, 480, tw, 46, 8); g.stroke();
    g.fillStyle = '#e9e3d4'; g.fillText(menuToast, 480, 510);
  }
  if (EMBED) {
    g.fillStyle = 'rgba(20,24,31,0.9)'; rrect(848, 18, 94, 34, 7); g.fill(); g.strokeStyle = '#39414d'; g.lineWidth = 1; rrect(848, 18, 94, 34, 7); g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#c6ced6'; g.font = '500 14px ' + FONT; g.fillText('나가기', 895, 40); g.textAlign = 'left';
  }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
function drawSubtitles() {
  for (var i = 0; i < run.active.length; i++) {
    var a = run.active[i]; if (a.def.kind !== 'whisper' || a.entry.cam !== run.cam) continue;
    var lines = OBS_STORIES[a.def.arg.story || 0], tt = run.elapsed - a.t0;
    g.fillStyle = 'rgba(0,0,0,0.66)'; g.fillRect(46, 384, 868, 74);
    g.textAlign = 'center'; g.font = '500 22px ' + SERIF;
    var fl = run.mapId === 'school' ? (0.62 + 0.32 * Math.abs(Math.sin(run.elapsed / 140))) : 0.96;
    for (var li = 0; li < lines.length; li++) {
      var st = li * 1.15; if (tt < st * 1000) continue;
      var txt = lines[li].slice(0, Math.max(0, Math.floor((tt - st * 1000) / 1000 * 22))); if (!txt) continue;
      g.fillStyle = 'rgba(238,240,232,' + fl + ')'; g.fillText(txt, 480, 408 + li * 22);
    }
  }
}
function drawHud(now) {
  var map = run.map, el = run.elapsed;
  g.textBaseline = 'alphabetic';
  g.fillStyle = 'rgba(0,0,0,0.42)'; g.fillRect(0, 0, CW, 48);
  g.textAlign = 'left'; g.fillStyle = '#eae5d8'; g.font = '700 21px ' + FONT; g.fillText(map.name, 18, 32);
  var tw = g.measureText(map.name).width;
  if (Math.floor(now / 600) % 2 === 0) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(18 + tw + 20, 25, 5, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#f0ede3'; g.font = '700 13px ' + MONO; g.fillText('REC', 18 + tw + 31, 30);
  // clock (not a countdown): 22:00 -> 06:00
  g.textAlign = 'right'; g.fillStyle = el > 540000 ? '#ff5a4a' : '#f2efe6'; g.font = '700 30px ' + MONO; g.fillText(obsFmtClock(el), 944, 34);
  g.fillStyle = '#8593a0'; g.font = '500 11px ' + FONT; g.fillText('근무 종료 06:00', 944, 46);
  // counts
  g.textAlign = 'left'; g.fillStyle = '#a8b4bf'; g.font = '500 14px ' + FONT; g.fillText('보고 ' + run.fixed + '   오신고 ' + run.wrong, 18, 464);
  g.textAlign = 'right'; g.fillStyle = '#7c8996'; g.fillText('이상현상 ' + run.active.length + '건 감지 중', 808, 464);
  // bottom bar
  g.fillStyle = 'rgba(4,6,9,0.86)'; g.fillRect(0, 470, CW, 70);
  g.fillStyle = '#1a2029'; g.fillRect(0, 470, CW, 1);
  for (var i = 0; i < 4; i++) {
    var x = OBS_BTN.CAM_X0 + i * (OBS_BTN.CAM_W + OBS_BTN.CAM_GAP), y = OBS_BTN.CAM_Y, w = OBS_BTN.CAM_W, h = OBS_BTN.CAM_H, on = run.cam === i;
    g.fillStyle = on ? '#d95f3a' : '#161b23'; rrect(x, y, w, h, 7); g.fill();
    g.lineWidth = on ? 2 : 1; g.strokeStyle = on ? '#ffb694' : '#333c48'; rrect(x, y, w, h, 7); g.stroke();
    g.textAlign = 'left'; g.fillStyle = on ? '#1b0e09' : '#cfd7df'; g.font = '700 17px ' + FONT; g.fillText('0' + (i + 1), x + 14, y + 34);
    g.font = '500 16px ' + FONT; g.fillStyle = on ? '#1b0e09' : '#aab6c2'; g.fillText(map.cams[i], x + 48, y + 34);
  }
  // report button with pending / cooldown state
  var pending = !!run.pending, cd = Math.max(0, run.cooldownUntil - now), rlab = pending ? '확인 중' : cd > 0 ? '대기 ' + Math.ceil(cd / 1000) + 's' : '신고';
  var rOn = !pending && cd <= 0;
  g.fillStyle = rOn ? '#2a2013' : '#14181e'; rrect(RB.x, RB.y, RB.w, RB.h, 7); g.fill();
  g.lineWidth = rOn ? 2 : 1; g.strokeStyle = rOn ? '#c9a45c' : '#333c48'; rrect(RB.x, RB.y, RB.w, RB.h, 7); g.stroke();
  g.textAlign = 'center'; g.fillStyle = rOn ? '#f0d9a4' : '#77828e'; g.font = '700 20px ' + FONT; g.fillText(rlab, RB.x + RB.w / 2, RB.y + 29);
  g.font = '500 11px ' + FONT; g.fillStyle = rOn ? '#a98d55' : '#5a646f'; g.fillText('이상현상 신고', RB.x + RB.w / 2, RB.y + 45);
  // pending progress
  if (pending) {
    var left = Math.max(0, run.pending.resolveAt - now), p = 1 - left / OBS_REPORT.delay;
    g.fillStyle = 'rgba(8,11,15,0.82)'; rrect(330, 54, 300, 34, 8); g.fill();
    g.fillStyle = '#3a4450'; g.fillRect(346, 76, 268, 4); g.fillStyle = '#c9a45c'; g.fillRect(346, 76, 268 * Math.min(1, p), 4);
    g.textAlign = 'center'; g.fillStyle = '#e0d6bd'; g.font = '600 14px ' + FONT; g.fillText('접수됨 — 결과 확인 중 ' + (left / 1000).toFixed(1) + 's', 480, 71);
  }
  drawSubtitles();
  // toast / result
  if (run.toast && now < run.toast.until) {
    g.font = '700 25px ' + FONT; var tw2 = g.measureText(run.toast.text).width + 60;
    g.fillStyle = 'rgba(8,11,15,0.82)'; rrect(480 - tw2 / 2, 226, tw2, 46, 9); g.fill();
    g.textAlign = 'center'; g.fillStyle = run.toast.color; g.fillText(run.toast.text, 480, 257);
  }
  if (now < run.okFlashUntil) { g.fillStyle = 'rgba(70,225,150,0.08)'; g.fillRect(0, 0, CW, CH); }
  if (run.report.open) drawReportPanel(now);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
/* ---------------- input ---------------- */
cv.addEventListener('pointerdown', function (e) {
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  if (!audioReady && mode === 'menu') startMenuAudio();
  if (!audioReady) audioReady = true;
  var pos = evtPos(e), now = performance.now();
  if (mode === 'menu') {
    if (EMBED && pos.x >= 848 && pos.x <= 942 && pos.y >= 18 && pos.y <= 52) { closeAll(); return; }
    for (var i = 0; i < 3; i++) { var r = cardRect(i); if (pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) { if (mapUnlocked(i)) startRun(OBS_MAPS[i].id); else { playOne('sfx/report_wrong', 0.45); menuToast = '이전 구역을 통과해야 합니다'; menuToastUntil = now + 1300; } return; } }
    return;
  }
  if (mode !== 'play' || !run) return;
  if (run.report.open) { handlePanelClick(pos); return; }
  if (pos.y >= OBS_BTN.CAM_Y - 8) {
    if (pos.x >= RB.x && pos.x <= RB.x + RB.w && pos.y >= RB.y && pos.y <= RB.y + RB.h) { tryOpenReport(now); return; }
    for (var c = 0; c < 4; c++) {
      var bx = OBS_BTN.CAM_X0 + c * (OBS_BTN.CAM_W + OBS_BTN.CAM_GAP);
      if (pos.x >= bx && pos.x <= bx + OBS_BTN.CAM_W && pos.y >= OBS_BTN.CAM_Y && pos.y <= OBS_BTN.CAM_Y + OBS_BTN.CAM_H) {
        if (run.cam !== c) { run.cam = c; run.camSwitchAt = now; playOne('sfx/glitch', 0.3); }
        return;
      }
    }
    return;
  }
  // tapping the feed opens the report panel (no direct click-to-report)
  tryOpenReport(now);
});
window.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { if (mode === 'play' && run && run.report.open) run.report.open = false; else closeAll(); }
});
window.addEventListener('resize', fit);

/* ---------------- QA ---------------- */
function updateDataset() {
  if (!cv || !cv.dataset) return;
  cv.dataset.mode = mode; cv.dataset.map = run ? run.mapId : ''; cv.dataset.cam = run ? String(run.cam) : '';
  cv.dataset.rt = run ? String(Math.round(run.elapsed || 0)) : ''; cv.dataset.fixed = run ? String(run.fixed) : String(progress.length);
  cv.dataset.active = run ? String(run.active.length) : '0'; cv.dataset.caught = mode === 'caught' ? '1' : '0';
  cv.dataset.feedfps = String(Math.round(fpsProbe.feedFps || 0));
}
function worldStats(w) {
  var meshes = 0, tris = 0, mats = {}, tx = {}, lights = 0, objects = 0;
  w.scene.traverse(function (o) {
    objects++;
    if (o.isMesh) {
      meshes++; var geo = o.geometry;
      var n = geo && geo.index ? geo.index.count / 3 : (geo && geo.attributes && geo.attributes.position ? geo.attributes.position.count / 3 : 0);
      tris += n;
      var arr = Array.isArray(o.material) ? o.material : [o.material];
      arr.forEach(function (m) { if (!m) return; mats[m.uuid] = 1; ['map', 'emissiveMap', 'normalMap', 'roughnessMap'].forEach(function (k) { if (m[k]) tx[m[k].uuid] = 1; }); });
    }
    if (o.isLight) lights++;
  });
  var rooms = w.rooms.map(function (rm) { var cnt = 0; rm.grp.traverse(function (o) { if (o.isMesh || o.isGroup) cnt++; }); return { cam: rm.idx, objects: cnt }; });
  return { objects: objects, meshes: meshes, triangles: Math.round(tris), materials: Object.keys(mats).length, textures: Object.keys(tx).length, lights: lights, rooms: rooms };
}
if (QA) {
  window.__obsQA = {
    state: function () {
      var now = performance.now();
      if (!run) return { mode: mode, progress: progress.slice(), audio: AUD.log.slice(-8) };
      return { mode: mode, map: run.mapId, cam: run.cam, elapsed: Math.round(run.elapsed), fixed: run.fixed, wrong: run.wrong,
        active: run.active.map(function (a) { return { id: a.def.id, kind: a.def.kind, cat: obsAnomCat(a.def), cam: a.entry.cam, t: Math.round(run.elapsed - a.t0), patience: a.entry.patience, hit: hitFor(a) }; }),
        reportOpen: !!run.report.open, selRoom: run.report.room, selCat: run.report.cat,
        pending: run.pending ? { room: run.pending.room, cat: run.pending.cat, msLeft: Math.max(0, Math.round(run.pending.resolveAt - now)) } : null,
        cooldownMs: Math.max(0, Math.round(run.cooldownUntil - now)), lastResult: run.lastResult, toast: run.toast && now < run.toast.until ? run.toast.text : '',
        clock: obsFmtClock(run.elapsed), caught: mode === 'caught', audio: AUD.log.slice(-10) };
    },
    start: function (mapId) { return startRun(mapId, true); },
    cam: function (i) { if (run) { run.cam = i; run.camSwitchAt = performance.now(); } },
    skip: function (ms) { if (run) run.t0 -= ms; },
    force: function (id, camIdx) {
      if (!run) return -1; var def = obsAnomDef(run.mapId, id); if (!def) return -1;
      var cam = camIdx !== undefined ? camIdx : def.cams[0]; run.cam = cam; run.camSwitchAt = performance.now();
      var entry = { t: run.elapsed, id: id, tier: def.tier, cam: cam, patience: def.patience || OBS_TIER_BASE[def.tier] };
      spawnEntry(entry); return run.active.length - 1;
    },
    ageActive: function (ms) { if (run) run.active.forEach(function (a) { a.t0 -= ms; }); },
    fixActive: function () { if (run && run.active.length) fixAnomaly(run.active[0]); },
    fail: function () { if (run && run.active.length) { var a = run.active[0]; a.t0 = run.elapsed - a.entry.patience - 5; } },
    clearSoon: function () { if (run) run.t0 = performance.now() - OBS_DURATION + 150; },
    stutter: function () { if (run) { run.stutterUntil = run.elapsed + 700; } },
    video: function () { return { feedFps: +fpsProbe.feedFps.toFixed(1), uiFps: +fpsProbe.uiFps.toFixed(1), feedFrames: feedFrames, stutter: !!(run && run.stutterUntil > run.elapsed), prof: { render: +PROF.render.toFixed(1), post: +PROF.post.toFixed(1) }, audio: AUD.log.slice(-5) }; },
    stats: function () { var out = {}; OBS_MAPS.forEach(function (m) { out[m.id] = worldStats(getWorld(m.id)); }); return out; },
    checkProps: function () {
      var miss = [];
      OBS_MAPS.forEach(function (m) {
        var w = getWorld(m.id);
        OBS_ANOM[m.id].forEach(function (a) {
          var p = a.arg && a.arg.prop; if (p && !w.props[p]) miss.push(m.id + ':' + a.id + ':prop:' + p);
          if (a.kind === 'swap' && a.arg.mat && !w.mats[a.arg.mat]) miss.push(m.id + ':' + a.id + ':mat:' + a.arg.mat);
        });
      });
      return miss;
    },
    modelBoxes: function () { var out = {}; MODEL_IDS.forEach(function (id) { if (!MODELS[id]) { out[id] = null; return; } var b = new THREE.Box3().setFromObject(MODELS[id]); var sz = new THREE.Vector3(); b.getSize(sz); out[id] = { min: [+b.min.x.toFixed(2), +b.min.y.toFixed(2), +b.min.z.toFixed(2)], max: [+b.max.x.toFixed(2), +b.max.y.toFixed(2), +b.max.z.toFixed(2)], size: [+sz.x.toFixed(2), +sz.y.toFixed(2), +sz.z.toFixed(2)] }; }); return out; },
    openPanel: function () { if (run) { run.report.open = true; run.report.room = null; run.report.cat = null; } },
    panelRects: function () { return panelRects(); },
    select: function (room, catId) { if (run) { run.report.room = room; run.report.cat = catId; } },
    report: function (room, catId) { if (!run) return false; run.report.room = room; run.report.cat = catId; return submitReport(performance.now()); },
    pendingLeft: function () { return run && run.pending ? Math.max(0, Math.round(run.pending.resolveAt - performance.now())) : 0; },
    audioLog: function () { return AUD.log.slice(); }
  };
}

/* ---------------- main loop & boot ---------------- */
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!lastFrameAt) lastFrameAt = now;
  lastFrameAt = now;
  fpsProbe.ui++;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (mode === 'loading') drawLoading();
  else if (mode === 'menu') drawMenu(now);
  else if (mode === 'play' && run) {
    updateAnomalies(now);
    if (mode === 'play' && run) {
      if (run.elapsed > run.nextStutterAt && run.stutterUntil <= run.elapsed) {
        run.stutterUntil = run.elapsed + OBS_VIDEO.stutterDur;
        run.nextStutterAt = run.elapsed + OBS_VIDEO.stutterGap[0] + Math.random() * (OBS_VIDEO.stutterGap[1] - OBS_VIDEO.stutterGap[0]);
      }
      var fnow = run.elapsed < run.stutterUntil ? OBS_VIDEO.stutterFps : OBS_VIDEO.fps, step = 1000 / fnow;
      if (!run.lastFeedAt) run.lastFeedAt = now - step;
      var due = now - run.lastFeedAt >= step - 1.5;
      var stutterSkip = run.elapsed < run.stutterUntil && (feedFrames % 4 === 0) && run.elapsed - run.lastStutterFrame < 35;
      if (due && !stutterSkip) {
        run.lastFeedAt += step; if (now - run.lastFeedAt > step * 3) run.lastFeedAt = now;
        renderFeedFrame(now); fpsProbe.feed++; run.lastStutterFrame = run.elapsed;
      }
      if (feedC) blitFeed();
      drawHud(now);
    }
  }
  if (mode === 'caught' && run) drawCaught(now);
  if (now - fpsProbe.t0 >= 1000) {
    var el = now - fpsProbe.t0;
    fpsProbe.feedFps = fpsProbe.feed * 1000 / el; fpsProbe.uiFps = fpsProbe.ui * 1000 / el;
    fpsProbe.feed = 0; fpsProbe.ui = 0; fpsProbe.t0 = now;
  }
  updateDataset();
}

function boot() {
  fit(); loadProgress();
  initGL();
  window.__errs = window.__errs || [];
  preloadAll(function (p) { loadP = p; }).then(function () {
    mode = 'menu'; fpsProbe.t0 = performance.now(); fpsProbe.feed = 0; fpsProbe.ui = 0;
    raf = requestAnimationFrame(frame);
  }).catch(function (e) { window.__errs.push('boot:' + (e && e.message)); mode = 'menu'; raf = requestAnimationFrame(frame); });
}
boot();

})();
