# Model selection status

## Current implementation

The first release uses OpenCV's built-in HOG people detector as a CPU-capable
baseline. It can localize upright, pedestrian-like people without downloading
weights at startup. Its limitations are material: it is not a general
person-instance detector, and its raw SVM margin is not a calibrated
probability. The API names this score explicitly and does not present it as
confidence.

## Candidates to benchmark

| Candidate | Expected strengths | Costs and risks | Decision status |
| --- | --- | --- | --- |
| OpenCV HOG baseline | Low setup cost, CPU inference, no runtime model download | Narrow detection conditions; weak for varied pose, occlusion, and crowded scenes | Included only as a transparent baseline |
| torchvision Faster R-CNN ResNet-50 FPN | Mature COCO person detector; standard PyTorch serving path | Higher memory and latency; larger dependency and model artifact; benchmark on target hardware | Evaluate against an authorized, versioned dataset |
| RT-DETR | Modern end-to-end detector candidate; potential GPU throughput benefits | Runtime and accuracy depend on model size; model-card, weights, and data terms must be checked | Evaluate only after artifact/license review |
| Ultralytics YOLO family | Broad tooling and fast model variants | Package/model licensing can have commercial implications; artifacts and versions need explicit approval | Exclude until licensing review and workload benchmark |

This table is a shortlist, not a claim of measured comparative performance.
Before selecting a production detector, record dataset provenance, model and
weight hashes, exact license terms, hardware, precision/recall/mAP, throughput,
latency percentiles, and failure cases. Keep an inference interface so the
baseline can be replaced without changing API contracts.

## Age estimation

Apparent-age estimation is disabled. No candidate is enabled until its training
data and license are reviewed and it is evaluated for broad age-band accuracy,
calibration, abstention behavior, and relevant image conditions. The product
must not represent visual estimates as verified age. Race/ethnicity and gender
identity are not model outputs; if later collected, they must be explicit,
voluntary self-reports with separate consent and storage controls.
