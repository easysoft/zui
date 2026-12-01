import './less/index.less';
import $ from 'jquery';
import installKindeditor from '../../public/kindeditor';

installKindeditor(['comment', 'lastComment'], '5fa24ade36d6c');

$(function() {
    const diffButton =
        '<button type="button" class="btn btn-mini btn-icon btn-strip"><i class="icon icon-code icon-sm"></i></button>';
    const newBoxID = '';
    const oldBoxID = '';
    $('blockquote.textdiff').each(function() {
        newBoxID = $(this).parent().attr('id');
        if(newBoxID != oldBoxID) {
            oldBoxID = newBoxID;
            if($(this).html() != $(this).next().html()) $(this).closest('.history-changes').before(
                diffButton);
        }
    });
});

$(function() {
    const $body = $('body', window.parent.document);
    if($body.hasClass('hide-modal-close')) $body.removeClass('hide-modal-close');
});
